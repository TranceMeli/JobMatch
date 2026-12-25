using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Tests.Support;
using static backend.Tests.Integration.ApiHelpers;

namespace backend.Tests.Integration;

public class QuestionnaireAndMatchingTests : IClassFixture<JobMatchFactory>
{
    private readonly JobMatchFactory _factory;

    public QuestionnaireAndMatchingTests(JobMatchFactory factory) => _factory = factory;

    [Fact]
    public async Task Fragebogen_liefert_45_Fragen_mit_Kategorien_und_Skalenbeschriftung()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);

        var json = await client.GetJsonAsync($"/api/questionnaires/{Job}");
        var questions = json.GetProperty("questions").EnumerateArray().ToList();

        Assert.Equal(45, questions.Count);
        Assert.All(questions, q => Assert.False(string.IsNullOrEmpty(q.GetProperty("category").GetString())));
        var scale = questions.First(q => q.GetProperty("key").GetString() == "pairProgramming");
        Assert.Equal("gar nicht", scale.GetProperty("scaleMin").GetString());
    }

    [Fact]
    public async Task Fehlende_Pflichtantwort_wird_mit_verstaendlicher_Meldung_abgelehnt()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);
        var answers = Answers.ApplicantRequired();
        answers.Remove("technologies");

        var response = await client.SaveAnswersAsync(answers);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Mit welchen Technologien", await ErrorOf(response));
    }

    [Theory]
    [InlineData("officeDays", "7")]
    [InlineData("pairProgramming", 9)]
    [InlineData("tools", "Git")]
    public async Task Ungueltige_optionale_Antworten_werden_abgelehnt(string key, object value)
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);

        var response = await client.SaveAnswersAsync(Answers.Merge(Answers.ApplicantRequired(), new() { [key] = value }));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Gueltige_Antworten_werden_gespeichert_und_wieder_geladen()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);

        var save = await client.SaveAnswersAsync(Answers.Merge(Answers.ApplicantRequired(), Answers.ApplicantOptional()));
        var stored = await client.GetJsonAsync($"/api/questionnaires/{Job}/answers");

        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
        Assert.Equal("2", stored.GetProperty("officeDays").GetString());
        Assert.Equal(5, stored.GetProperty("buddy").GetInt32());
    }

    [Fact]
    public async Task Swipe_Rueckgaengig_und_Match_Ablauf()
    {
        var user = _factory.CreateHttpsClient();
        var company = _factory.CreateHttpsClient();
        await user.LoginAsync(UserEmail, UserPassword);
        await company.LoginAsync(CompanyEmail, CompanyPassword);
        Assert.Equal(HttpStatusCode.OK, (await user.SaveAnswersAsync(Answers.ApplicantRequired())).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await company.SaveAnswersAsync(Answers.CompanyRequired())).StatusCode);

        // Bewerberin sieht das Unternehmen mit Score und Gründen
        var candidates = (await user.GetJsonAsync($"/api/matching/candidates?jobType={Job}")).EnumerateArray().ToList();
        var techBau = Assert.Single(candidates);
        var companyId = techBau.GetProperty("userId").GetString()!;
        var jobId = techBau.GetProperty("jobId").GetInt32();
        Assert.Equal("Junior Frontend Developer", techBau.GetProperty("title").GetString());
        Assert.InRange(techBau.GetProperty("matchScore").GetInt32(), 1, 100);
        Assert.NotEmpty(techBau.GetProperty("matchReasons").EnumerateArray());

        // Passen und rückgängig machen -> Karte ist wieder da
        var pass = await user.LikeAsync(jobId, companyId, positive: false);
        Assert.Equal(HttpStatusCode.OK, pass.StatusCode);
        Assert.Empty((await user.GetJsonAsync($"/api/matching/candidates?jobType={Job}")).EnumerateArray());
        Assert.Equal(HttpStatusCode.NoContent, (await user.DeleteAsync($"/api/matching/interest?targetUserId={companyId}&jobId={jobId}")).StatusCode);
        Assert.Single((await user.GetJsonAsync($"/api/matching/candidates?jobType={Job}")).EnumerateArray());

        // Beide zeigen Interesse -> Match mit freigeschaltetem Kontakt
        var userLike = await user.LikeAsync(jobId);
        Assert.False((await userLike.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("matched").GetBoolean());

        var userId = (await user.GetJsonAsync("/api/auth/me")).GetProperty("id").GetString()!;
        var companyLike = await company.LikeAsync(jobId, userId);
        Assert.True((await companyLike.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("matched").GetBoolean());

        var match = Assert.Single((await company.GetJsonAsync("/api/matching/matches")).EnumerateArray());
        Assert.Equal(UserEmail, match.GetProperty("email").GetString());

        // Ein entstandenes Match lässt sich nicht stillschweigend rückgängig machen
        var undo = await company.DeleteAsync($"/api/matching/interest?targetUserId={userId}&jobId={jobId}");
        Assert.Equal(HttpStatusCode.Conflict, undo.StatusCode);
    }

    public static TheoryData<string[], string> InvalidMusts => new()
    {
        { ["workModel", "autonomy", "onboarding", "teamStyle"], "höchstens 3" },
        { ["motivation"], "kein Muss" }, // Freitext
        { ["gibtEsNicht"], "kein Muss" },
        { ["travel"], "Beantworte zuerst" },
    };

    [Theory]
    [MemberData(nameof(InvalidMusts))]
    public async Task Ungueltige_Muss_Kriterien_werden_abgelehnt(string[] musts, string message)
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);

        var response = await client.SaveAnswersAsync(Answers.Merge(Answers.ApplicantRequired(), new() { ["mustHaves"] = musts }));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains(message, await ErrorOf(response));
    }

    [Fact]
    public async Task Interesse_am_eigenen_Profil_wird_abgelehnt()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(CompanyEmail, CompanyPassword);
        var ownId = (await client.GetJsonAsync("/api/auth/me")).GetProperty("id").GetString();

        var response = await client.LikeAsync(await client.DemoJobIdAsync(), ownId);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
