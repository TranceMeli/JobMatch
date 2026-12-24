using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Tests.Support;
using static backend.Tests.Integration.ApiHelpers;

namespace backend.Tests.Integration;

public class AuthTests : IClassFixture<JobMatchFactory>
{
    private readonly JobMatchFactory _factory;

    public AuthTests(JobMatchFactory factory) => _factory = factory;

    [Fact]
    public async Task Login_mit_Demo_Konto_liefert_Token_und_Rolle()
    {
        var client = _factory.CreateHttpsClient();

        var response = await client.PostAsJsonAsync("/api/auth/login", new { email = UserEmail, password = UserPassword });
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.False(string.IsNullOrEmpty(json.GetProperty("accessToken").GetString()));
        Assert.Contains("User", json.GetProperty("roles").EnumerateArray().Select(r => r.GetString()));
        Assert.Contains(response.Headers.GetValues("Set-Cookie"), c => c.StartsWith("refreshToken=") && c.Contains("httponly", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Falsches_Passwort_ergibt_401()
    {
        var client = _factory.CreateHttpsClient();

        var response = await client.PostAsJsonAsync("/api/auth/login", new { email = UserEmail, password = "falsch12345" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_ohne_Token_ergibt_401_und_mit_Token_die_Nutzerdaten()
    {
        var client = _factory.CreateHttpsClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);

        await client.LoginAsync(CompanyEmail, CompanyPassword);
        var me = await client.GetJsonAsync("/api/auth/me");

        Assert.Equal(CompanyEmail, me.GetProperty("email").GetString());
        Assert.Contains("Company", me.GetProperty("roles").EnumerateArray().Select(r => r.GetString()));
    }

    [Fact]
    public async Task Refresh_rotiert_das_Token_und_erkennt_Wiederverwendung()
    {
        var client = _factory.CreateHttpsClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new { email = UserEmail, password = UserPassword });
        var oldCookie = login.Headers.GetValues("Set-Cookie").First(c => c.StartsWith("refreshToken=")).Split(';')[0];

        // 1. Refresh mit gültigem Cookie -> neues Token
        var refreshed = await client.PostAsync("/api/auth/refresh", null);
        Assert.Equal(HttpStatusCode.OK, refreshed.StatusCode);
        var newCookie = refreshed.Headers.GetValues("Set-Cookie").First(c => c.StartsWith("refreshToken=")).Split(';')[0];
        Assert.NotEqual(oldCookie, newCookie);

        // 2. Altes, bereits verbrauchtes Token erneut senden -> 401
        var attacker = _factory.CreateHttpsClient();
        var reuse = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        reuse.Headers.Add("Cookie", oldCookie);
        Assert.Equal(HttpStatusCode.Unauthorized, (await attacker.SendAsync(reuse)).StatusCode);

        // 3. Wiederverwendung widerruft alle aktiven Tokens -> auch das neue ist ungültig
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/auth/refresh", null)).StatusCode);
    }

    [Fact]
    public async Task Registrierung_mit_vorhandener_Email_wird_abgelehnt()
    {
        var client = _factory.CreateHttpsClient();

        var response = await client.PostAsJsonAsync("/api/auth/register",
            new { firstName = "Anna", lastName = "Test", email = UserEmail, password = "Passwort123!" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Cors_erlaubt_nur_konfigurierte_Origins()
    {
        var client = _factory.CreateHttpsClient();

        async Task<string?> AllowedOrigin(string origin)
        {
            var request = new HttpRequestMessage(HttpMethod.Options, "/api/auth/login");
            request.Headers.Add("Origin", origin);
            request.Headers.Add("Access-Control-Request-Method", "POST");
            var response = await client.SendAsync(request);
            return response.Headers.TryGetValues("Access-Control-Allow-Origin", out var values) ? values.Single() : null;
        }

        Assert.Equal("http://localhost:5173", await AllowedOrigin("http://localhost:5173"));
        Assert.Null(await AllowedOrigin("https://evil.example"));
    }
}

public class ProductionSeedingTests : IClassFixture<ProductionJobMatchFactory>
{
    private readonly ProductionJobMatchFactory _factory;

    public ProductionSeedingTests(ProductionJobMatchFactory factory) => _factory = factory;

    [Fact]
    public async Task In_Production_gibt_es_keine_Demo_Konten()
    {
        var client = _factory.CreateHttpsClient();

        var response = await client.PostAsJsonAsync("/api/auth/login", new { email = UserEmail, password = UserPassword });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task In_Production_klappt_die_Registrierung_und_das_Test_Postfach_ist_nicht_erreichbar()
    {
        var client = _factory.CreateHttpsClient();

        var register = await client.PostAsJsonAsync("/api/auth/register",
            new { firstName = "Test", lastName = "Person", email = "prod@example.com", password = NewPassword });

        Assert.Equal(HttpStatusCode.OK, register.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/dev/mailbox")).StatusCode);
    }
}
