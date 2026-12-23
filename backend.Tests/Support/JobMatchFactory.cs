using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace backend.Tests.Support;

/// <summary>
/// Startet die echte API im Speicher – mit eigener, temporärer SQLite-Datei und Test-JWT-Schlüssel.
/// Im Development-Modus legt der Seeder die beiden Demo-Konten an.
/// </summary>
public class JobMatchFactory : WebApplicationFactory<Program>
{
    public const string TestKey = "test-key-only-for-automated-tests-0123456789abcdef";
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"jobmatch-test-{Guid.NewGuid():N}.db");

    protected virtual string Environment => "Development";

    /// <summary>Hoch, weil sich die Tests einer Klasse sehr oft anmelden; null = Wert aus appsettings.json. Das Limit selbst prüft RateLimitTests.</summary>
    protected virtual string? AuthAttempts => "1000";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(Environment);
        builder.UseSetting("ConnectionStrings:DefaultConnection", $"Data Source={_dbPath}");
        builder.UseSetting("JwtSettings:Key", TestKey);
        builder.UseSetting("Frontend:Urls:0", "http://localhost:5173");
        if (AuthAttempts is not null) builder.UseSetting("RateLimiting:AuthAttempts", AuthAttempts);
        builder.UseSetting("Logging:LogLevel:Default", "Warning");
        builder.UseSetting("Logging:LogLevel:Microsoft.EntityFrameworkCore", "Warning");
    }

    /// <summary>Client mit https-Basisadresse, damit das Secure-Refresh-Cookie mitgeschickt wird.</summary>
    public HttpClient CreateHttpsClient() =>
        CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost"), HandleCookies = true });

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        try { File.Delete(_dbPath); } catch (IOException) { /* Datei noch gesperrt – Temp-Ordner räumt auf */ }
    }
}

/// <summary>Gleiche App im Production-Modus: keine Demo-Konten.</summary>
public class ProductionJobMatchFactory : JobMatchFactory
{
    protected override string Environment => "Production";
}
