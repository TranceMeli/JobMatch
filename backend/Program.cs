using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using RefreshTokens.Api.Auth;
using RefreshTokens.Api.Controllers;
using RefreshTokens.Api.Data;
using RefreshTokens.Api.Entities;
using RefreshTokens.Api.Services;
using System.Globalization;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("JwtSettings"));
var jwtSettings = builder.Configuration.GetSection("JwtSettings").Get<JwtSettings>()
    ?? throw new InvalidOperationException("Der 'JwtSettings'-Abschnitt fehlt in appsettings.json.");

// Der Schlüssel gehört nicht ins Repository: lokal über User Secrets, sonst über die Umgebungsvariable JwtSettings__Key.
if (Encoding.UTF8.GetByteCount(jwtSettings.Key) < 32)
    throw new InvalidOperationException(
        "JwtSettings:Key fehlt oder ist kürzer als 32 Byte. Lokal setzen mit: " +
        "dotnet user-secrets set \"JwtSettings:Key\" \"<langer zufälliger Wert>\"");

var frontendUrls = builder.Configuration.GetSection("Frontend:Urls").Get<string[]>() is { Length: > 0 } urls
    ? urls
    : [builder.Configuration["Frontend:Url"] ?? "http://localhost:5173"];

builder.Services.AddControllers();

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=jobmatch.db"));

builder.Services.AddIdentityCore<ApplicationUser>(options =>
{
    options.Password.RequiredLength = 8;
    options.User.RequireUniqueEmail = true;
})
    .AddRoles<IdentityRole>()
    .AddEntityFrameworkStores<AppDbContext>()
    .AddDefaultTokenProviders(); // Links zum Bestätigen und Zurücksetzen, 24 Stunden gültig

builder.Services.AddDataProtection();

builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddSingleton<MatchingService>();
builder.Services.AddSingleton(new FrontendLinks(frontendUrls));

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddSingleton<DevMailbox>();
    builder.Services.AddSingleton<IEmailSender>(sp => sp.GetRequiredService<DevMailbox>());
}
else
{
    builder.Services.AddSingleton<IEmailSender, UnconfiguredEmailSender>();
}

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins(frontendUrls)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials());
});

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.Key)),
            ValidateIssuer = true,
            ValidIssuer = jwtSettings.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtSettings.Audience,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
        };

        // Ein Access-Token bleibt nach dem Löschen des Kontos noch Minuten gültig – ohne Konto wird es abgelehnt
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var userId = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier) ?? context.Principal?.FindFirstValue("sub");
                var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                if (!await db.Users.AnyAsync(u => u.Id == userId)) context.Fail("Das Konto existiert nicht mehr.");
            },
        };
    });

builder.Services.AddAuthorization();

// Bremst das Durchprobieren von Passwörtern: begrenzte Versuche pro IP-Adresse und Endpunkt.
// Hinter einem Reverse Proxy zusätzlich ForwardedHeaders mit bekannten Proxys konfigurieren,
// sonst teilen sich alle Nutzer die Adresse des Proxys. X-Forwarded-For wird hier bewusst nicht ausgewertet.
var authAttempts = builder.Configuration.GetValue("RateLimiting:AuthAttempts", 10);
var authWindow = TimeSpan.FromSeconds(builder.Configuration.GetValue("RateLimiting:AuthWindowSeconds", 60));

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy(AuthController.RateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
        $"{context.Connection.RemoteIpAddress}|{context.Request.Path.Value?.ToLowerInvariant()}",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = authAttempts, Window = authWindow, QueueLimit = 0 }));

    options.OnRejected = async (context, cancellationToken) =>
    {
        var wait = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter) ? retryAfter : authWindow;
        var seconds = Math.Max(1, (int)Math.Ceiling(wait.TotalSeconds));
        context.HttpContext.Response.Headers.RetryAfter = seconds.ToString(CultureInfo.InvariantCulture);
        await context.HttpContext.Response.WriteAsJsonAsync(
            new { error = $"Zu viele Versuche. Warte {seconds} Sekunden und versuche es dann erneut." }, cancellationToken);
    };
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo { Title = "JobMatch API", Version = "v1" });
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Access-Token. Beispiel: \"Bearer {token}\"",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer",
    });
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    await db.Database.MigrateAsync();
    await DbSeeder.EnsureRolesAsync(app.Services);

    // Demo-Konten mit bekannten Passwörtern nur lokal anlegen
    if (app.Environment.IsDevelopment())
        await DbSeeder.SeedAsync(app.Services);
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseCors(); // vor dem Rate-Limit, damit der Browser auch die 429-Antwort lesen darf
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
// Für Integrationstests (WebApplicationFactory<Program>)
public partial class Program { }
