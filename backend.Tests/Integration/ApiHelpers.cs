using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace backend.Tests.Integration;

public sealed record MailToken(string UserId, string Token);

public static class ApiHelpers
{
    public const string Job = "Junior%20Developer";
    public const string UserEmail = "user@jobmatch.com";
    public const string UserPassword = "User123!";
    public const string CompanyEmail = "admin@jobmatch.com";
    public const string CompanyPassword = "Admin123!";

    public static async Task<string> LoginAsync(this HttpClient client, string email, string password)
    {
        var response = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        response.EnsureSuccessStatusCode();
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        var token = json.GetProperty("accessToken").GetString()!;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return token;
    }

    /// <summary>Registriert ein Konto, bestätigt die Adresse über das Test-Postfach und meldet es an. Liefert die Nutzer-ID.</summary>
    public static async Task<string> RegisterAndLoginAsync(this HttpClient client, string email, string? companyName = null)
    {
        var register = await client.PostAsJsonAsync("/api/auth/register", new
        {
            firstName = "Test",
            lastName = "Person",
            email,
            password = NewPassword,
            accountType = companyName is null ? "applicant" : "company",
            companyName,
        });
        register.EnsureSuccessStatusCode();
        (await client.PostAsJsonAsync("/api/auth/confirm-email", await client.TokenFromMailAsync(email))).EnsureSuccessStatusCode();
        await client.LoginAsync(email, NewPassword);
        return (await client.GetJsonAsync("/api/auth/me")).GetProperty("id").GetString()!;
    }

    public const string NewPassword = "Passwort123!";

    /// <summary>Nutzer-ID und Token aus dem Link der neuesten E-Mail.</summary>
    public static async Task<MailToken> TokenFromMailAsync(this HttpClient client, string email)
    {
        var link = (await client.MailsForAsync(email))[0].GetProperty("link").GetString()!;
        var query = System.Web.HttpUtility.ParseQueryString(link[(link.IndexOf('?') + 1)..]);
        return new MailToken(query["uid"]!, query["token"]!);
    }

    public static async Task<List<JsonElement>> MailsForAsync(this HttpClient client, string email) =>
        (await client.GetJsonAsync("/api/dev/mailbox")).EnumerateArray()
            .Where(m => m.GetProperty("to").GetString() == email).ToList();

    /// <summary>ID der vom Seeder angelegten Stelle des Demo-Unternehmens.</summary>
    public static async Task<int> DemoJobIdAsync(this HttpClient company) =>
        (await company.GetJsonAsync("/api/jobs")).EnumerateArray().First().GetProperty("id").GetInt32();

    public static object NewJob(string title = "QA Engineer", string jobType = "QA Engineer") => new
    {
        title,
        jobType,
        location = "Berlin",
        workModel = "Remote",
        salaryMin = 45000,
        salaryMax = 52000,
        skills = new[] { "Playwright" },
        tasks = "Du automatisierst Tests für unsere Web-App.",
    };

    public static Task<HttpResponseMessage> LikeAsync(this HttpClient client, int jobId, string? targetUserId = null, bool positive = true) =>
        client.PostAsJsonAsync("/api/matching/interest", new { jobId, targetUserId, positive });

    public static Task<HttpResponseMessage> SaveAnswersAsync(this HttpClient client, Dictionary<string, object?> answers) =>
        client.PostAsJsonAsync($"/api/questionnaires/{Job}", new { answers });

    public static async Task<JsonElement> GetJsonAsync(this HttpClient client, string url)
    {
        var response = await client.GetAsync(url);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    public static async Task<string> ErrorOf(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error").GetString()!;
}
