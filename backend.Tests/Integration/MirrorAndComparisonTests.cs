using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Tests.Support;
using static backend.Tests.Integration.ApiHelpers;

namespace backend.Tests.Integration;

public class MirrorAndComparisonTests : IClassFixture<JobMatchFactory>
{
    private readonly JobMatchFactory _factory;

    public MirrorAndComparisonTests(JobMatchFactory factory) => _factory = factory;

    [Fact]
    public async Task Spiegelfragen_liefern_37_Paare_in_7_Kategorien_mit_beiden_Formulierungen()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);

        var pairs = (await client.GetJsonAsync($"/api/questionnaires/{Job}/mirror")).EnumerateArray().ToList();

        Assert.Equal(37, pairs.Count);
        Assert.Equal(7, pairs.Select(p => p.GetProperty("category").GetString()).Distinct().Count());
        Assert.All(pairs, p =>
        {
            var applicant = p.GetProperty("applicant");
            var company = p.GetProperty("company");
            Assert.NotEqual(applicant.GetProperty("text").GetString(), company.GetProperty("text").GetString());
            Assert.Equal(p.GetProperty("category").GetString(), company.GetProperty("category").GetString());
        });
    }

    [Fact]
    public async Task Spiegelfragen_sind_ohne_Anmeldung_nicht_erreichbar()
    {
        var response = await _factory.CreateHttpsClient().GetAsync($"/api/questionnaires/{Job}/mirror");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Unbekannte_Jobkategorie_liefert_404_bei_Spiegelfragen()
    {
        var client = _factory.CreateHttpsClient();
        await client.LoginAsync(UserEmail, UserPassword);

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/questionnaires/Astronaut/mirror")).StatusCode);
    }

    [Fact]
    public async Task Vergleich_ist_ohne_gegenseitiges_Match_gesperrt_und_danach_aus_eigener_Sicht_lesbar()
    {
        var user = _factory.CreateHttpsClient();
        var company = _factory.CreateHttpsClient();
        await user.LoginAsync(UserEmail, UserPassword);
        await company.LoginAsync(CompanyEmail, CompanyPassword);
        await user.SaveAnswersAsync(Answers.Merge(Answers.ApplicantRequired(), Answers.ApplicantOptional()));
        await company.SaveAnswersAsync(Answers.Merge(Answers.CompanyRequired(), Answers.CompanyOptional()));

        var companyId = (await company.GetJsonAsync("/api/auth/me")).GetProperty("id").GetString()!;
        var userId = (await user.GetJsonAsync("/api/auth/me")).GetProperty("id").GetString()!;

        // Noch kein Match -> Antworten der Gegenseite bleiben verborgen
        Assert.Equal(HttpStatusCode.NotFound, (await user.GetAsync($"/api/matching/compare?targetUserId={companyId}&jobType={Job}")).StatusCode);

        // Nur einseitiges Interesse reicht nicht
        await user.PostAsJsonAsync("/api/matching/interest", new { targetUserId = companyId, jobType = "Junior Developer", positive = true });
        Assert.Equal(HttpStatusCode.NotFound, (await user.GetAsync($"/api/matching/compare?targetUserId={companyId}&jobType={Job}")).StatusCode);

        await company.PostAsJsonAsync("/api/matching/interest", new { targetUserId = userId, jobType = "Junior Developer", positive = true });

        var fromUser = await user.GetJsonAsync($"/api/matching/compare?targetUserId={companyId}&jobType={Job}");
        var fromCompany = await company.GetJsonAsync($"/api/matching/compare?targetUserId={userId}&jobType={Job}");

        Assert.InRange(fromUser.GetProperty("score").GetInt32(), 1, 100);
        Assert.Equal(fromUser.GetProperty("score").GetInt32(), fromCompany.GetProperty("score").GetInt32());

        var german = fromUser.GetProperty("items").EnumerateArray().First(i => i.GetProperty("topic").GetString() == "Deutschniveau");
        Assert.Equal("C1", german.GetProperty("ownAnswer").GetString());
        Assert.Equal("B2", german.GetProperty("otherAnswer").GetString());
        Assert.Equal("match", german.GetProperty("status").GetString());

        var germanCompany = fromCompany.GetProperty("items").EnumerateArray().First(i => i.GetProperty("topic").GetString() == "Deutschniveau");
        Assert.Equal("B2", germanCompany.GetProperty("ownAnswer").GetString());
        Assert.Equal("C1", germanCompany.GetProperty("otherAnswer").GetString());
    }

    [Fact]
    public async Task Vergleich_ohne_Anmeldung_ist_nicht_erreichbar()
    {
        var response = await _factory.CreateHttpsClient().GetAsync($"/api/matching/compare?targetUserId=x&jobType={Job}");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
