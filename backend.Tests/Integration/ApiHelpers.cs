using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace backend.Tests.Integration;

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
