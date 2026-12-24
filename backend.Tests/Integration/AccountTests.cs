using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Tests.Support;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using RefreshTokens.Api.Data;
using static backend.Tests.Integration.ApiHelpers;

namespace backend.Tests.Integration;

/// <summary>Kontoart, E-Mail-Bestätigung und neues Passwort.</summary>
public class AccountAccessTests(JobMatchFactory factory) : IClassFixture<JobMatchFactory>
{
    private static object Registration(string email, string? accountType = null, string? companyName = null) =>
        new { firstName = "Test", lastName = "Person", email, password = NewPassword, accountType, companyName };

    [Fact]
    public async Task Unternehmen_registrieren_sich_mit_eigener_Rolle_und_vorbereitetem_Profil()
    {
        var client = factory.CreateHttpsClient();
        await client.RegisterAndLoginAsync("firma@beispiel.de", "Nordlicht GmbH");

        var me = await client.GetJsonAsync("/api/auth/me");
        Assert.Equal(["Company"], me.GetProperty("roles").EnumerateArray().Select(r => r.GetString()));
        Assert.Equal("Nordlicht GmbH", (await client.GetJsonAsync("/api/profile")).GetProperty("name").GetString());
    }

    [Theory]
    [InlineData("company", null, "Namen des Unternehmens")]
    [InlineData("admin", "Firma", "Wähle")]
    [InlineData("Admin", null, "Wähle")]
    public async Task Ungueltige_Kontoart_oder_fehlender_Firmenname_wird_abgelehnt(string type, string? company, string message)
    {
        var response = await factory.CreateHttpsClient().PostAsJsonAsync("/api/auth/register", Registration("art@beispiel.de", type, company));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains(message, await ErrorOf(response));
    }

    [Fact]
    public async Task Anmeldung_ist_erst_nach_der_Bestaetigung_moeglich()
    {
        const string email = "unbestaetigt@beispiel.de";
        var client = factory.CreateHttpsClient();
        await client.PostAsJsonAsync("/api/auth/register", Registration(email));
        Task<HttpResponseMessage> Login(string password) => client.PostAsJsonAsync("/api/auth/login", new { email, password });

        // Ohne richtiges Passwort verrät die Antwort nichts über das Konto
        Assert.Equal(HttpStatusCode.Unauthorized, (await Login("falsch12345")).StatusCode);
        var blocked = await Login(NewPassword);
        Assert.Equal(HttpStatusCode.Forbidden, blocked.StatusCode);
        Assert.Equal("email_unconfirmed", (await blocked.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString());

        var token = await client.TokenFromMailAsync(email);
        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsJsonAsync("/api/auth/confirm-email", token)).StatusCode);
        // Link ein zweites Mal geöffnet: kein Fehler
        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsJsonAsync("/api/auth/confirm-email", token)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Login(NewPassword)).StatusCode);
    }

    [Fact]
    public async Task Falscher_Bestaetigungslink_wird_abgelehnt()
    {
        const string email = "falscher-link@beispiel.de";
        var client = factory.CreateHttpsClient();
        await client.PostAsJsonAsync("/api/auth/register", Registration(email));
        var token = await client.TokenFromMailAsync(email);

        var response = await client.PostAsJsonAsync("/api/auth/confirm-email", token with { Token = "abc" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("ungültig oder abgelaufen", await ErrorOf(response));
    }

    [Theory]
    [InlineData("forgot-password")]
    [InlineData("resend-confirmation")]
    public async Task Antwort_verraet_nicht_ob_eine_Adresse_registriert_ist(string endpoint)
    {
        var client = factory.CreateHttpsClient();

        var known = await client.PostAsJsonAsync($"/api/auth/{endpoint}", new { email = UserEmail });
        var unknown = await client.PostAsJsonAsync($"/api/auth/{endpoint}", new { email = "niemand@beispiel.de" });

        Assert.Equal(HttpStatusCode.NoContent, known.StatusCode);
        Assert.Equal(known.StatusCode, unknown.StatusCode);
        Assert.Equal(await known.Content.ReadAsStringAsync(), await unknown.Content.ReadAsStringAsync());
        Assert.Empty(await client.MailsForAsync("niemand@beispiel.de"));
    }

    [Fact]
    public async Task Bestaetigung_laesst_sich_erneut_anfordern()
    {
        const string email = "nochmal@beispiel.de";
        var client = factory.CreateHttpsClient();
        await client.PostAsJsonAsync("/api/auth/register", Registration(email));

        await client.PostAsJsonAsync("/api/auth/resend-confirmation", new { email });

        Assert.Equal(2, (await client.MailsForAsync(email)).Count);
        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsJsonAsync("/api/auth/confirm-email", await client.TokenFromMailAsync(email))).StatusCode);
    }

    [Fact]
    public async Task Neues_Passwort_gilt_einmalig_und_beendet_alte_Sitzungen()
    {
        const string email = "vergessen@beispiel.de";
        const string changed = "NeuesPasswort1!";
        var oldSession = factory.CreateHttpsClient();
        await oldSession.RegisterAndLoginAsync(email);
        var client = factory.CreateHttpsClient();
        await client.PostAsJsonAsync("/api/auth/forgot-password", new { email });
        var token = await client.TokenFromMailAsync(email);
        Task<HttpResponseMessage> Reset(string newPassword) =>
            client.PostAsJsonAsync("/api/auth/reset-password", new { token.UserId, token.Token, newPassword });

        var weak = await Reset("kurz");
        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);
        Assert.Contains("mindestens 8 Zeichen", await ErrorOf(weak));
        Assert.Equal(HttpStatusCode.NoContent, (await Reset(changed)).StatusCode);

        // Link verbraucht, altes Passwort ungültig, alte Sitzung abgemeldet
        Assert.Equal(HttpStatusCode.BadRequest, (await Reset("NochEins123!")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/auth/login", new { email, password = NewPassword })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await oldSession.PostAsync("/api/auth/refresh", null)).StatusCode);
        await client.LoginAsync(email, changed);
    }

    [Fact]
    public async Task Links_in_E_Mails_zeigen_nie_auf_eine_fremde_Herkunft()
    {
        var client = factory.CreateHttpsClient();
        client.DefaultRequestHeaders.Add("Origin", "https://evil.example");

        await client.PostAsJsonAsync("/api/auth/forgot-password", new { email = CompanyEmail });

        var mail = (await client.MailsForAsync(CompanyEmail))[0];
        Assert.StartsWith("http://localhost:5173/#passwort-zuruecksetzen?", mail.GetProperty("link").GetString());
    }
}

/// <summary>Auskunft und Löschung (Art. 15, 17 und 20 DSGVO).</summary>
public class AccountDataTests(JobMatchFactory factory) : IClassFixture<JobMatchFactory>
{
    [Fact]
    public async Task Export_enthaelt_alle_eigenen_Daten_aber_keine_Zugangsdaten()
    {
        var client = factory.CreateHttpsClient();
        await client.RegisterAndLoginAsync("export@beispiel.de", "Export GmbH");
        await client.SaveAnswersAsync(Answers.CompanyRequired());
        await client.PostAsJsonAsync("/api/jobs", NewJob("Testerin"));

        var response = await client.GetAsync("/api/account/export");
        var text = await response.Content.ReadAsStringAsync();
        var json = JsonDocument.Parse(text).RootElement;

        Assert.Equal("export@beispiel.de", json.GetProperty("konto").GetProperty("email").GetString());
        Assert.Equal("Export GmbH", json.GetProperty("profil").GetProperty("name").GetString());
        Assert.Equal("Testerin", json.GetProperty("stellen")[0].GetProperty("title").GetString());
        Assert.True(json.GetProperty("frageboegen")[0].GetProperty("antworten").TryGetProperty("juniorReason", out _));
        Assert.DoesNotContain("hash", text, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("token", text, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Loeschen_verlangt_das_Passwort()
    {
        var client = factory.CreateHttpsClient();
        await client.RegisterAndLoginAsync("bleibt@beispiel.de");

        var response = await client.PostAsJsonAsync("/api/account/delete", new { password = "falsch12345" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Loeschen_entfernt_alle_Daten_und_beendet_die_Sitzung()
    {
        const string email = "weg@beispiel.de";
        var company = factory.CreateHttpsClient();
        await company.LoginAsync(CompanyEmail, CompanyPassword);
        await company.SaveAnswersAsync(Answers.CompanyRequired());
        var jobId = await company.DemoJobIdAsync();
        var companyId = (await company.GetJsonAsync("/api/auth/me")).GetProperty("id").GetString();

        var client = factory.CreateHttpsClient();
        var id = await client.RegisterAndLoginAsync(email);
        await client.PostAsJsonAsync("/api/profile", new { name = "Weg Damit" });
        await client.SaveAnswersAsync(Answers.ApplicantRequired());
        await client.LikeAsync(jobId);
        await company.LikeAsync(jobId, id);
        await client.PostAsJsonAsync("/api/safety/reports", new { targetUserId = companyId, jobId, reason = "Spam oder Betrug" });

        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsJsonAsync("/api/account/delete", new { password = NewPassword })).StatusCode);

        // Das noch nicht abgelaufene Access-Token gilt sofort nicht mehr
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/auth/refresh", null)).StatusCode);
        Assert.Empty(await client.MailsForAsync(email));
        Assert.Empty((await company.GetJsonAsync("/api/matching/matches")).EnumerateArray());

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.False(await db.Users.AnyAsync(x => x.Id == id));
        Assert.False(await db.Profiles.AnyAsync(x => x.UserId == id));
        Assert.False(await db.QuestionnaireResponses.AnyAsync(x => x.UserId == id));
        Assert.False(await db.RefreshTokens.AnyAsync(x => x.UserId == id));
        Assert.False(await db.Interests.AnyAsync(x => x.FromUserId == id || x.ToUserId == id));
        Assert.False(await db.Reports.AnyAsync(x => x.ReporterId == id));
    }
}
