using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Tests.Support;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using RefreshTokens.Api.Data;
using static backend.Tests.Integration.ApiHelpers;

namespace backend.Tests.Integration;

/// <summary>Stellen verwalten und pro Stelle matchen.</summary>
public class JobPostingTests(JobMatchFactory factory) : IClassFixture<JobMatchFactory>
{
    private const string Ux = "UX%2FUI%20Designer";

    private async Task<HttpClient> CompanyAsync(string email)
    {
        var client = factory.CreateHttpsClient();
        await client.RegisterAndLoginAsync(email, "Firma " + email);
        return client;
    }

    private static async Task<int> CreateJobAsync(HttpClient company, object job)
    {
        var response = await company.PostAsJsonAsync("/api/jobs", job);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetInt32();
    }

    [Fact]
    public async Task Stelle_anlegen_bearbeiten_und_pausieren()
    {
        var company = await CompanyAsync("stellen@beispiel.de");
        var id = await CreateJobAsync(company, NewJob());

        var update = await company.PutAsJsonAsync($"/api/jobs/{id}", NewJob("QA Engineer (Junior)"));
        await company.PutAsJsonAsync($"/api/jobs/{id}/active", new { isActive = false });

        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        var job = Assert.Single((await company.GetJsonAsync("/api/jobs")).EnumerateArray());
        Assert.Equal("QA Engineer (Junior)", job.GetProperty("title").GetString());
        Assert.False(job.GetProperty("isActive").GetBoolean());
        Assert.False(job.GetProperty("hasQuestionnaire").GetBoolean());
    }

    [Theory]
    [InlineData("title", " ", "Titel")]
    [InlineData("jobType", "Astronaut", "Jobkategorie")]
    [InlineData("location", "", "Standort")]
    [InlineData("workModel", "Mars", "Arbeitsmodell")]
    [InlineData("salaryMin", 90000, "Mindestgehalt")]
    [InlineData("salaryMax", -1, "Jahresgehalt")]
    [InlineData("tasks", "", "Aufgaben")]
    [InlineData("experienceLevel", "Chef", "Erfahrungslevel")]
    public async Task Ungueltige_Angaben_werden_mit_Hinweis_abgelehnt(string field, object value, string message)
    {
        var company = factory.CreateHttpsClient();
        await company.LoginAsync(CompanyEmail, CompanyPassword);
        var job = JsonSerializer.Deserialize<Dictionary<string, object>>(JsonSerializer.Serialize(NewJob()))!;
        job[field] = value;

        var response = await company.PostAsJsonAsync("/api/jobs", job);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains(message, await ErrorOf(response));
    }

    [Fact]
    public async Task Bewerber_duerfen_keine_Stellen_anlegen()
    {
        var user = factory.CreateHttpsClient();
        await user.LoginAsync(UserEmail, UserPassword);

        Assert.Equal(HttpStatusCode.Forbidden, (await user.PostAsJsonAsync("/api/jobs", NewJob())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await user.GetAsync("/api/jobs")).StatusCode);
    }

    [Fact]
    public async Task Fremde_Stellen_lassen_sich_weder_aendern_noch_fuer_Bewertungen_nutzen()
    {
        var owner = await CompanyAsync("besitzer@beispiel.de");
        var other = await CompanyAsync("fremd@beispiel.de");
        var id = await CreateJobAsync(owner, NewJob());

        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync($"/api/jobs/{id}", NewJob("Gekapert"))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync($"/api/jobs/{id}/active", new { isActive = false })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/matching/candidates?jobId={id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.LikeAsync(id, "x")).StatusCode);
    }

    [Fact]
    public async Task Matching_laeuft_pro_Stelle_auch_in_einer_neuen_Kategorie_mit_Schraegstrich()
    {
        var company = await CompanyAsync("design@beispiel.de");
        var first = await CreateJobAsync(company, NewJob("UX Designer", "UX/UI Designer"));
        var second = await CreateJobAsync(company, NewJob("UI Designer", "UX/UI Designer"));
        var user = factory.CreateHttpsClient();
        var userId = await user.RegisterAndLoginAsync("designerin@beispiel.de");
        await user.PostAsJsonAsync("/api/profile", new { name = "Dana Design" });

        var own = new Dictionary<string, object?> { ["technologies"] = new[] { "Figma" }, ["developmentFocus"] = new[] { "Prototyping" }, ["careerDirection"] = new[] { "UI Design" }, ["workModel"] = "Remote" };
        var theirs = new Dictionary<string, object?> { ["technologies"] = new[] { "Figma" }, ["developmentFocus"] = new[] { "Prototyping" }, ["careerSupport"] = new[] { "UI Design" }, ["workModel"] = new[] { "Vor Ort" } };
        var saveOwn = await user.PostAsJsonAsync($"/api/questionnaires/{Ux}", new { answers = Answers.Merge(Answers.ApplicantRequired(), own) });
        var saveTheirs = await company.PostAsJsonAsync($"/api/questionnaires/{Ux}", new { answers = Answers.Merge(Answers.CompanyRequired(), theirs) });
        Assert.Equal(HttpStatusCode.OK, saveOwn.StatusCode);
        Assert.Equal(HttpStatusCode.OK, saveTheirs.StatusCode);

        // Zwei Stellen desselben Unternehmens = zwei Karten
        var cards = (await user.GetJsonAsync($"/api/matching/candidates?jobType={Ux}")).EnumerateArray().ToList();
        Assert.Equal(2, cards.Count);
        Assert.Contains("Sehr gute Übereinstimmung bei den Design-Programmen", cards[0].GetProperty("matchReasons").EnumerateArray().Select(r => r.GetString()));

        await user.LikeAsync(first);
        Assert.Equal(second, Assert.Single((await user.GetJsonAsync($"/api/matching/candidates?jobType={Ux}")).EnumerateArray()).GetProperty("jobId").GetInt32());

        // Interesse des Unternehmens für die andere Stelle ergibt kein Match
        await company.LikeAsync(second, userId);
        Assert.Empty((await user.GetJsonAsync("/api/matching/matches")).EnumerateArray());
        await company.LikeAsync(first, userId);
        var match = Assert.Single((await user.GetJsonAsync("/api/matching/matches")).EnumerateArray());
        Assert.Equal("UX Designer", match.GetProperty("jobTitle").GetString());

        // Das Arbeitsmodell der Stelle (Remote) zählt, nicht die allgemeine Antwort (Vor Ort)
        var compare = await user.GetJsonAsync($"/api/matching/compare?targetUserId={match.GetProperty("userId").GetString()}&jobId={first}");
        var workModel = compare.GetProperty("items").EnumerateArray().Single(i => i.GetProperty("topic").GetString() == "Arbeitsmodell");
        Assert.Equal("match", workModel.GetProperty("status").GetString());
        Assert.Contains(compare.GetProperty("items").EnumerateArray(), i => i.GetProperty("topic").GetString() == "Design-Programme");

        // Mit Bewertungen steht die Kategorie fest
        Assert.Equal(HttpStatusCode.Conflict, (await company.PutAsJsonAsync($"/api/jobs/{first}", NewJob("UX Designer", "QA Engineer"))).StatusCode);
    }

    private static List<JsonElement> List(JsonElement card, string property) => card.GetProperty(property).EnumerateArray().ToList();

    [Fact]
    public async Task Karte_zeigt_Datenbasis_und_Eckdaten_ohne_den_Gehaltswunsch_zu_verraten()
    {
        var company = await CompanyAsync("eckdaten@beispiel.de");
        await company.PostAsJsonAsync("/api/questionnaires/Data%20Analyst", new { answers = Analyst(Answers.CompanyRequired(), "careerSupport") });
        var jobId = await CreateJobAsync(company, new
        {
            title = "Analyst", jobType = "Data Analyst", location = "Berlin", workModel = "Hybrid", salaryMin = 42000, salaryMax = 48000,
            skills = new[] { "SQL" }, tasks = "Du wertest Daten aus.", experienceLevel = "Junior",
        });
        var user = factory.CreateHttpsClient();
        var userId = await user.RegisterAndLoginAsync("gehalt@beispiel.de");
        await user.PostAsJsonAsync("/api/profile", new { name = "Gesa Gehalt", salaryExpectation = "50123", location = "Berlin", experienceLevel = "Junior", skills = new[] { "SQL" } });
        await user.PostAsJsonAsync("/api/questionnaires/Data%20Analyst", new { answers = Analyst(Answers.ApplicantRequired(), "careerDirection") });

        var job = Assert.Single((await user.GetJsonAsync("/api/matching/candidates?jobType=Data%20Analyst")).EnumerateArray());
        Assert.Equal(44, job.GetProperty("totalCriteria").GetInt32());
        Assert.Equal(12, job.GetProperty("comparedCriteria").GetInt32()); // acht Pflichtfragen und vier Eckdaten
        Assert.Equal("Junior", job.GetProperty("experienceLevel").GetString());
        Assert.Contains("2.123 €", Assert.Single(List(job, "hints")).GetString());

        var response = await company.GetStringAsync($"/api/matching/candidates?jobId={jobId}");
        Assert.DoesNotContain("50123", response);
        Assert.DoesNotContain("2.123", response);
        var applicant = Assert.Single(JsonDocument.Parse(response).RootElement.EnumerateArray());
        Assert.Equal("Das Gehalt passt nur teilweise", Assert.Single(List(applicant, "hints")).GetString());

        // Nach dem Match sehen beide die Beträge
        await user.LikeAsync(jobId);
        await company.LikeAsync(jobId, userId);
        var compare = await company.GetJsonAsync($"/api/matching/compare?targetUserId={userId}&jobId={jobId}");
        Assert.Equal("50.123 €", List(compare, "items")[0].GetProperty("otherAnswer").GetString());
    }

    private static Dictionary<string, object?> Analyst(Dictionary<string, object?> answers, string careerKey) => Answers.Merge(answers, new()
    {
        ["technologies"] = new[] { "SQL" }, ["developmentFocus"] = new[] { "A/B-Tests" }, [careerKey] = new[] { "Data Science" },
    });

    [Fact]
    public async Task Nicht_erfuelltes_Muss_steht_am_Ende_und_zeigt_keine_fremden_Antworten()
    {
        var company = await CompanyAsync("muss@beispiel.de");
        await company.PostAsJsonAsync("/api/questionnaires/QA%20Engineer", new { answers = Qa(Answers.CompanyRequired(), "careerSupport", new() { ["germanLevel"] = "C1", ["mustHaves"] = new[] { "germanLevel" } }) });
        object QaJob(string title, string workModel) => new { title, jobType = "QA Engineer", location = "Berlin", workModel, skills = Array.Empty<string>(), tasks = "Du testest." };
        var onSite = await CreateJobAsync(company, QaJob("Vor Ort", "Vor Ort"));
        var hybrid = await CreateJobAsync(company, QaJob("Hybrid", "Hybrid"));

        var user = factory.CreateHttpsClient();
        await user.RegisterAndLoginAsync("musskandidatin@beispiel.de");
        await user.PostAsJsonAsync("/api/profile", new { name = "Mara Muss" });
        async Task<List<JsonElement>> CardsAsync(string german)
        {
            var save = await user.PostAsJsonAsync("/api/questionnaires/QA%20Engineer", new { answers = Qa(Answers.ApplicantRequired(), "careerDirection", new() { ["germanLevel"] = german, ["mustHaves"] = new[] { "workModel" } }) });
            Assert.Equal(HttpStatusCode.OK, save.StatusCode);
            return (await user.GetJsonAsync("/api/matching/candidates?jobType=QA%20Engineer")).EnumerateArray().ToList();
        }

        // Eigenes Muss: das Arbeitsmodell der Stelle ist ohnehin öffentlich
        var cards = await CardsAsync("C1");
        Assert.Equal([hybrid, onSite], cards.Select(c => c.GetProperty("jobId").GetInt32()));
        Assert.Empty(List(cards[0], "mustConflicts"));
        var own = Assert.Single(List(cards[1], "mustConflicts"));
        Assert.True(own.GetProperty("ownMust").GetBoolean());
        Assert.Equal("Hybrid", own.GetProperty("ownAnswer").GetString());
        Assert.Equal("Vor Ort", own.GetProperty("otherAnswer").GetString());

        // Muss der Gegenseite: Thema und eigene Antwort, aber nicht deren Antwort
        cards = await CardsAsync("A2");
        var theirs = Assert.Single(List(cards[0], "mustConflicts"));
        Assert.False(theirs.GetProperty("ownMust").GetBoolean());
        Assert.Equal("Deutschniveau", theirs.GetProperty("topic").GetString());
        Assert.Equal("A2", theirs.GetProperty("ownAnswer").GetString());
        Assert.Equal(JsonValueKind.Null, theirs.GetProperty("otherAnswer").ValueKind);

        var applicant = Assert.Single((await company.GetJsonAsync($"/api/matching/candidates?jobId={onSite}")).EnumerateArray());
        Assert.All(List(applicant, "mustConflicts"), c => Assert.Equal(JsonValueKind.Null, c.GetProperty("otherAnswer").ValueKind));
        Assert.Equal(2, List(applicant, "mustConflicts").Count);
    }

    private static Dictionary<string, object?> Qa(Dictionary<string, object?> answers, string careerKey, Dictionary<string, object?> more) => Answers.Merge(answers, new()
    {
        ["technologies"] = new[] { "Playwright" }, ["developmentFocus"] = new[] { "API-Tests" }, [careerKey] = new[] { "Testmanagement" },
    }, more);

    [Fact]
    public async Task Pausierte_Stellen_sind_unsichtbar_und_nicht_bewertbar()
    {
        var company = await CompanyAsync("pause@beispiel.de");
        await company.SaveAnswersAsync(Answers.CompanyRequired());
        var id = await CreateJobAsync(company, NewJob("Pausierte Stelle", "Junior Developer"));
        var user = factory.CreateHttpsClient();
        await user.LoginAsync(UserEmail, UserPassword);
        await user.SaveAnswersAsync(Answers.ApplicantRequired());
        async Task<bool> Visible() => (await user.GetJsonAsync($"/api/matching/candidates?jobType={Job}")).EnumerateArray()
            .Any(c => c.GetProperty("jobId").GetInt32() == id);
        Assert.True(await Visible());

        await company.PutAsJsonAsync($"/api/jobs/{id}/active", new { isActive = false });

        Assert.False(await Visible());
        Assert.Equal(HttpStatusCode.Conflict, (await user.LikeAsync(id)).StatusCode);
    }
}

/// <summary>Benachrichtigungen, Melden und Blockieren.</summary>
public class SafetyTests(JobMatchFactory factory) : IClassFixture<JobMatchFactory>
{
    /// <summary>Neue Bewerberin mit Match zum Demo-Unternehmen.</summary>
    private async Task<(HttpClient User, string UserId, HttpClient Company, string CompanyId, int JobId)> MatchAsync(string email, bool notify = true)
    {
        var company = factory.CreateHttpsClient();
        await company.LoginAsync(CompanyEmail, CompanyPassword);
        await company.SaveAnswersAsync(Answers.CompanyRequired());
        var jobId = await company.DemoJobIdAsync();
        var companyId = (await company.GetJsonAsync("/api/auth/me")).GetProperty("id").GetString()!;

        var user = factory.CreateHttpsClient();
        var userId = await user.RegisterAndLoginAsync(email);
        await user.PostAsJsonAsync("/api/profile", new { name = "Mia Match" });
        await user.SaveAnswersAsync(Answers.ApplicantRequired());
        if (!notify) await user.PutAsJsonAsync("/api/account/settings", new { notifyOnMatch = false });

        await user.LikeAsync(jobId);
        Assert.Equal(HttpStatusCode.OK, (await company.LikeAsync(jobId, userId)).StatusCode);
        return (user, userId, company, companyId, jobId);
    }

    private static async Task<int> CountAsync(HttpClient client, string url) => (await client.GetJsonAsync(url)).GetArrayLength();

    [Fact]
    public async Task Neues_Match_wird_gemeldet_und_bleibt_neu_bis_es_gesehen_wurde()
    {
        const string email = "neu-match@beispiel.de";
        var (user, userId, company, _, jobId) = await MatchAsync(email);

        Assert.Single(await user.MailsForAsync(email), m => m.GetProperty("subject").GetString() == "Neues Match mit TechBau GmbH");
        async Task<bool> IsNew() => (await user.GetJsonAsync("/api/matching/matches"))[0].GetProperty("isNew").GetBoolean();
        Assert.True(await IsNew());

        await user.PostAsync("/api/matching/matches/seen", null);
        Assert.False(await IsNew());

        // Für die andere Seite bleibt es neu, und erneutes Bewerten schickt keine zweite Mail
        Assert.Contains((await company.GetJsonAsync("/api/matching/matches")).EnumerateArray(),
            m => m.GetProperty("userId").GetString() == userId && m.GetProperty("isNew").GetBoolean());
        await company.LikeAsync(jobId, userId);
        Assert.Single(await user.MailsForAsync(email), m => m.GetProperty("subject").GetString()!.StartsWith("Neues Match"));
    }

    [Fact]
    public async Task Abgeschaltete_Benachrichtigung_schickt_keine_E_Mail()
    {
        const string email = "still@beispiel.de";
        var (user, _, _, _, _) = await MatchAsync(email, notify: false);

        Assert.DoesNotContain(await user.MailsForAsync(email), m => m.GetProperty("subject").GetString()!.StartsWith("Neues Match"));
        Assert.False((await user.GetJsonAsync("/api/auth/me")).GetProperty("notifyOnMatch").GetBoolean());
    }

    [Fact]
    public async Task Melden_mit_Blockieren_speichert_die_Meldung_und_loest_das_Match_auf()
    {
        var (user, userId, company, companyId, jobId) = await MatchAsync("melden@beispiel.de");

        var report = await user.PostAsJsonAsync("/api/safety/reports",
            new { targetUserId = companyId, jobId, reason = "Falsche oder irreführende Angaben", description = "Gehalt stimmt nicht.", block = true });

        Assert.Equal(HttpStatusCode.NoContent, report.StatusCode);
        Assert.Equal(0, await CountAsync(user, "/api/matching/matches"));
        Assert.Equal(0, await CountAsync(user, $"/api/matching/candidates?jobType={Job}"));
        Assert.DoesNotContain((await company.GetJsonAsync($"/api/matching/candidates?jobId={jobId}")).EnumerateArray(),
            c => c.GetProperty("userId").GetString() == userId);
        Assert.Equal(HttpStatusCode.NotFound, (await user.LikeAsync(jobId)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await company.LikeAsync(jobId, userId)).StatusCode);

        using var scope = factory.Services.CreateScope();
        var saved = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Reports.SingleAsync(x => x.ReporterId == userId);
        Assert.Equal("Gehalt stimmt nicht.", saved.Description);
    }

    [Fact]
    public async Task Aufgehobene_Blockierung_zeigt_die_Stelle_wieder_aber_nicht_das_Match()
    {
        var (user, _, _, companyId, _) = await MatchAsync("versoehnt@beispiel.de");
        await user.PostAsJsonAsync("/api/safety/blocks", new { userId = companyId });
        Assert.Equal("TechBau GmbH", (await user.GetJsonAsync("/api/safety/blocks"))[0].GetProperty("name").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await user.DeleteAsync($"/api/safety/blocks/{companyId}")).StatusCode);

        Assert.Equal(1, await CountAsync(user, $"/api/matching/candidates?jobType={Job}"));
        Assert.Equal(0, await CountAsync(user, "/api/matching/matches"));
    }

    [Fact]
    public async Task Ungueltige_Meldungen_werden_abgelehnt()
    {
        var user = factory.CreateHttpsClient();
        var ownId = await user.RegisterAndLoginAsync("ungueltig@beispiel.de");
        Task<HttpResponseMessage> Report(string target, string reason) =>
            user.PostAsJsonAsync("/api/safety/reports", new { targetUserId = target, reason });

        Assert.Equal(HttpStatusCode.BadRequest, (await Report("x", "Gefällt mir nicht")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Report(ownId, "Spam oder Betrug")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Report("gibt-es-nicht", "Spam oder Betrug")).StatusCode);
    }
}
