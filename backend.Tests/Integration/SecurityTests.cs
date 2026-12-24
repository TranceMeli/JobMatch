using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using backend.Tests.Support;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using RefreshTokens.Api.Auth;
using RefreshTokens.Api.Data;
using static backend.Tests.Integration.ApiHelpers;

namespace backend.Tests.Integration;

/// <summary>Zugriffsschutz, Token-Prüfung und Trennung der Nutzerdaten.</summary>
public class SecurityTests : IClassFixture<JobMatchFactory>
{
    private readonly JobMatchFactory _factory;

    public SecurityTests(JobMatchFactory factory) => _factory = factory;

    // Alle Endpunkte, die nur angemeldet erreichbar sein dürfen
    public static TheoryData<string, string> ProtectedEndpoints => new()
    {
        { "GET", "/api/auth/me" },
        { "GET", "/api/profile" },
        { "POST", "/api/profile" },
        { "GET", "/api/questionnaires/job-types" },
        { "GET", "/api/questionnaires/mine" },
        { "GET", $"/api/questionnaires/{Job}" },
        { "GET", $"/api/questionnaires/{Job}/answers" },
        { "POST", $"/api/questionnaires/{Job}" },
        { "GET", $"/api/matching/candidates?jobType={Job}" },
        { "POST", "/api/matching/interest" },
        { "DELETE", "/api/matching/interest?targetUserId=x&jobId=1" },
        { "GET", "/api/matching/matches" },
        { "POST", "/api/matching/matches/seen" },
        { "GET", "/api/jobs" },
        { "POST", "/api/jobs" },
        { "PUT", "/api/jobs/1" },
        { "PUT", "/api/jobs/1/active" },
        { "PUT", "/api/account/settings" },
        { "GET", "/api/account/export" },
        { "POST", "/api/account/delete" },
        { "POST", "/api/safety/reports" },
        { "GET", "/api/safety/blocks" },
        { "POST", "/api/safety/blocks" },
        { "DELETE", "/api/safety/blocks/x" },
        { "GET", "/api/secured" },
    };

    private static HttpRequestMessage Request(string method, string url, string? token = null)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), url);
        if (method is "POST" or "PUT") request.Content = JsonContent.Create(new { });
        if (token is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return request;
    }

    private string CreateToken(string signingKey, DateTime expires, string userId = "someone")
    {
        var settings = _factory.Services.GetRequiredService<IOptions<JwtSettings>>().Value;
        var token = new JwtSecurityToken(
            issuer: settings.Issuer,
            audience: settings.Audience,
            claims: [new Claim(JwtRegisteredClaimNames.Sub, userId), new Claim(ClaimTypes.Role, "Admin")],
            notBefore: expires.AddHours(-1),
            expires: expires,
            signingCredentials: new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)), SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    [Theory]
    [MemberData(nameof(ProtectedEndpoints))]
    public async Task Geschuetzte_Endpunkte_verlangen_Anmeldung(string method, string url)
    {
        var response = await _factory.CreateHttpsClient().SendAsync(Request(method, url));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Token_mit_fremdem_Schluessel_wird_abgelehnt()
    {
        var forged = CreateToken("ein-ganz-anderer-geheimer-schluessel-0123456789abcdef", DateTime.UtcNow.AddMinutes(10));

        var response = await _factory.CreateHttpsClient().SendAsync(Request("GET", "/api/auth/me", forged));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Abgelaufenes_Token_wird_abgelehnt()
    {
        var expired = CreateToken(JobMatchFactory.TestKey, DateTime.UtcNow.AddMinutes(-5));

        var response = await _factory.CreateHttpsClient().SendAsync(Request("GET", "/api/auth/me", expired));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Manipuliertes_Token_wird_abgelehnt()
    {
        var client = _factory.CreateHttpsClient();
        var token = await client.LoginAsync(UserEmail, UserPassword);

        // Rolle im Payload auf Admin ändern, Signatur bleibt die alte
        var parts = token.Split('.');
        var payload = Encoding.UTF8.GetString(Base64UrlEncoder.DecodeBytes(parts[1])).Replace("\"User\"", "\"Admin\"");
        var tampered = $"{parts[0]}.{Base64UrlEncoder.Encode(payload)}.{parts[2]}";

        var response = await _factory.CreateHttpsClient().SendAsync(Request("GET", "/api/auth/me", tampered));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Registrierung_kann_sich_keine_Admin_Rolle_geben()
    {
        var client = _factory.CreateHttpsClient();
        var register = await client.PostAsJsonAsync("/api/auth/register",
            new { firstName = "Eva", lastName = "Test", email = "eva@beispiel.de", password = "Passwort123!", roles = new[] { "Admin" } });
        Assert.Equal(HttpStatusCode.OK, register.StatusCode);

        await client.PostAsJsonAsync("/api/auth/confirm-email", await client.TokenFromMailAsync("eva@beispiel.de"));
        await client.LoginAsync("eva@beispiel.de", "Passwort123!");
        var me = await client.GetJsonAsync("/api/auth/me");

        Assert.Equal(["User"], me.GetProperty("roles").EnumerateArray().Select(r => r.GetString()));
    }

    [Fact]
    public async Task Zu_schwaches_Passwort_wird_bei_der_Registrierung_abgelehnt()
    {
        var response = await _factory.CreateHttpsClient().PostAsJsonAsync("/api/auth/register",
            new { firstName = "Kai", lastName = "Test", email = "kai@beispiel.de", password = "kurz" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Profil_wird_immer_unter_der_eigenen_ID_gespeichert()
    {
        var user = _factory.CreateHttpsClient();
        var company = _factory.CreateHttpsClient();
        await user.LoginAsync(UserEmail, UserPassword);
        await company.LoginAsync(CompanyEmail, CompanyPassword);
        var companyBefore = await company.GetJsonAsync("/api/profile");
        var companyId = companyBefore.GetProperty("userId").GetString();

        // Versuch, über eine untergeschobene userId das Unternehmensprofil zu überschreiben
        var save = await user.PostAsJsonAsync("/api/profile", new { name = "Gekapert", userId = companyId });
        Assert.Equal(HttpStatusCode.OK, save.StatusCode);

        var userAfter = await user.GetJsonAsync("/api/profile");
        var companyAfter = await company.GetJsonAsync("/api/profile");
        Assert.NotEqual(companyId, userAfter.GetProperty("userId").GetString());
        Assert.Equal(companyBefore.GetProperty("name").GetString(), companyAfter.GetProperty("name").GetString());
    }

    [Fact]
    public async Task Fragebogen_Antworten_sind_pro_Konto_getrennt()
    {
        var user = _factory.CreateHttpsClient();
        var company = _factory.CreateHttpsClient();
        await user.LoginAsync(UserEmail, UserPassword);
        await company.LoginAsync(CompanyEmail, CompanyPassword);
        await user.SaveAnswersAsync(Answers.ApplicantRequired());

        var companyAnswers = await company.GetJsonAsync($"/api/questionnaires/{Job}/answers");

        Assert.False(companyAnswers.TryGetProperty("motivation", out _), "Unternehmen darf die Antworten der Bewerberin nicht sehen");
    }
}

/// <summary>Profil-Endpunkte: Pflichtfeld, Speichern und Laden.</summary>
public class ProfileTests : IClassFixture<JobMatchFactory>
{
    private readonly JobMatchFactory _factory;

    public ProfileTests(JobMatchFactory factory) => _factory = factory;

    [Fact]
    public async Task Demo_Konto_hat_ein_vorbereitetes_Profil()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(CompanyEmail, CompanyPassword);

        var profile = await client.GetJsonAsync("/api/profile");

        Assert.Equal("TechBau GmbH", profile.GetProperty("name").GetString());
    }

    [Fact]
    public async Task Profil_ohne_Namen_wird_abgelehnt()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);

        var response = await client.PostAsJsonAsync("/api/profile", new { name = "   ", location = "Berlin" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("name ist erforderlich", await ErrorOf(response));
    }

    [Fact]
    public async Task Profil_wird_gespeichert_und_vollstaendig_geladen()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);

        var save = await client.PostAsJsonAsync("/api/profile",
            new { name = "  Anna Beispiel  ", location = "Berlin", skills = new[] { "React", "CSS" } });
        var profile = await client.GetJsonAsync("/api/profile");

        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
        Assert.Equal("Anna Beispiel", profile.GetProperty("name").GetString());
        Assert.Equal("Berlin", profile.GetProperty("location").GetString());
        Assert.Equal(["React", "CSS"], profile.GetProperty("skills").EnumerateArray().Select(s => s.GetString()));
    }

    [Fact]
    public async Task Neues_Konto_hat_noch_kein_Profil()
    {
        var client = _factory.CreateHttpsClient();
        await client.RegisterAndLoginAsync("neu@beispiel.de");

        var response = await client.GetAsync("/api/profile");

        // Ok(null) wird von ASP.NET Core als 204 ohne Inhalt ausgeliefert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal("", await response.Content.ReadAsStringAsync());
    }
}

/// <summary>Sitzungen: Abmelden, abgelaufene Refresh-Tokens.</summary>
public class SessionTests : IClassFixture<JobMatchFactory>
{
    private readonly JobMatchFactory _factory;

    public SessionTests(JobMatchFactory factory) => _factory = factory;

    [Fact]
    public async Task Refresh_ohne_Cookie_ergibt_401()
    {
        var response = await _factory.CreateHttpsClient().PostAsync("/api/auth/refresh", null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Nach_dem_Abmelden_ist_das_Refresh_Token_ungueltig()
    {
        var client = _factory.CreateHttpsClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new { email = UserEmail, password = UserPassword });
        var cookie = login.Headers.GetValues("Set-Cookie").First(c => c.StartsWith("refreshToken=")).Split(';')[0];

        var revoke = await client.PostAsync("/api/auth/revoke", null);
        Assert.Equal(HttpStatusCode.OK, revoke.StatusCode);

        // Auch wer das alte Cookie aufbewahrt hat, bekommt kein neues Token mehr
        var replay = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        replay.Headers.Add("Cookie", cookie);
        Assert.Equal(HttpStatusCode.Unauthorized, (await _factory.CreateHttpsClient().SendAsync(replay)).StatusCode);
    }

    [Fact]
    public async Task Abgelaufenes_Refresh_Token_wird_abgelehnt()
    {
        var client = _factory.CreateHttpsClient();
        await client.PostAsJsonAsync("/api/auth/login", new { email = CompanyEmail, password = CompanyPassword });

        // Alle Refresh-Tokens in der Test-Datenbank künstlich ablaufen lassen
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.RefreshTokens.ExecuteUpdateAsync(s => s.SetProperty(t => t.Expires, DateTime.UtcNow.AddMinutes(-1)));
        }

        var response = await client.PostAsync("/api/auth/refresh", null);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}

/// <summary>Randfälle beim Matching.</summary>
public class MatchingEdgeCaseTests : IClassFixture<JobMatchFactory>
{
    private readonly JobMatchFactory _factory;

    public MatchingEdgeCaseTests(JobMatchFactory factory) => _factory = factory;

    private async Task<(HttpClient Client, string Id)> NewApplicantAsync(string email, bool withQuestionnaire)
    {
        var client = _factory.CreateHttpsClient();
        var id = await client.RegisterAndLoginAsync(email);
        await client.PostAsJsonAsync("/api/profile", new { name = "Zweite Bewerberin" });
        if (withQuestionnaire) await client.SaveAnswersAsync(Answers.ApplicantRequired());
        return (client, id);
    }

    [Fact]
    public async Task Ohne_Fragebogen_gibt_es_einen_verstaendlichen_Hinweis_statt_Kandidaten()
    {
        var (client, _) = await NewApplicantAsync("ohne-fragebogen@beispiel.de", withQuestionnaire: false);

        var response = await client.GetAsync($"/api/matching/candidates?jobType={Job}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Fragebogen", await ErrorOf(response));
    }

    [Fact]
    public async Task Bewerber_koennen_nicht_mit_Bewerbern_matchen()
    {
        var user = _factory.CreateHttpsClient();
        await user.LoginAsync(UserEmail, UserPassword);
        await user.SaveAnswersAsync(Answers.ApplicantRequired());
        var (_, otherApplicantId) = await NewApplicantAsync("bewerberin2@beispiel.de", withQuestionnaire: true);

        var company = _factory.CreateHttpsClient();
        await company.LoginAsync(CompanyEmail, CompanyPassword);

        var response = await user.LikeAsync(await company.DemoJobIdAsync(), otherApplicantId);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Nur Bewerber und Unternehmen", await ErrorOf(response));
    }

    [Fact]
    public async Task Doppeltes_Interesse_legt_keinen_zweiten_Eintrag_an()
    {
        var user = _factory.CreateHttpsClient();
        var company = _factory.CreateHttpsClient();
        await user.LoginAsync(UserEmail, UserPassword);
        await company.LoginAsync(CompanyEmail, CompanyPassword);
        await user.SaveAnswersAsync(Answers.ApplicantRequired());
        await company.SaveAnswersAsync(Answers.CompanyRequired());
        var companyId = (await company.GetJsonAsync("/api/auth/me")).GetProperty("id").GetString();
        var jobId = await company.DemoJobIdAsync();

        for (var i = 0; i < 3; i++)
        {
            var like = await user.LikeAsync(jobId, positive: i != 1);
            Assert.Equal(HttpStatusCode.OK, like.StatusCode);
        }

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var interests = await db.Interests.Where(x => x.ToUserId == companyId).ToListAsync();
        var interest = Assert.Single(interests);
        Assert.True(interest.IsPositive, "Die letzte Bewertung gilt");
    }

    [Fact]
    public async Task Unbekannte_Jobkategorie_ergibt_404()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/questionnaires/Senior%20Astronaut")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsJsonAsync("/api/questionnaires/Senior%20Astronaut", new { answers = new { } })).StatusCode);
    }

    [Fact]
    public async Task Rueckgaengig_fuer_nie_bewertetes_Profil_ergibt_404()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);

        var response = await client.DeleteAsync($"/api/matching/interest?targetUserId=gibt-es-nicht&jobId=1");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}

/// <summary>Ohne ausreichend langen JWT-Schlüssel startet die API gar nicht erst.</summary>
public class MissingKeyFactory : JobMatchFactory
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.UseSetting("JwtSettings:Key", "zu-kurz");
    }
}

public class StartupTests
{
    [Fact]
    public void Start_ohne_ausreichenden_JWT_Schluessel_bricht_mit_klarer_Meldung_ab()
    {
        using var factory = new MissingKeyFactory();

        var error = Assert.ThrowsAny<Exception>(() => factory.CreateClient());

        Assert.Contains("JwtSettings:Key fehlt oder ist kürzer als 32 Byte", error.ToString());
    }
}
