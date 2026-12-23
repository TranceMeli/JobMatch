using System.Net;
using System.Net.Http.Json;
using backend.Tests.Support;
using Microsoft.AspNetCore.Hosting;
using static backend.Tests.Integration.ApiHelpers;

namespace backend.Tests.Integration;

/// <summary>API mit niedrigem Limit: drei Versuche pro Minute.</summary>
public class LowLimitFactory : JobMatchFactory
{
    protected override string? AuthAttempts => "3";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.UseSetting("RateLimiting:AuthWindowSeconds", WindowSeconds);
    }

    protected virtual string WindowSeconds => "60";
}

/// <summary>Kurzes Zeitfenster, um das Ablaufen der Sperre zu prüfen.</summary>
public class ShortWindowFactory : LowLimitFactory
{
    protected override string WindowSeconds => "5";
}

/// <summary>Verwendet die ausgelieferten Werte aus appsettings.json.</summary>
public class ShippedLimitFactory : JobMatchFactory
{
    protected override string? AuthAttempts => null;
}

/// <summary>Durchprobieren von Passwörtern wird gebremst. Jeder Test startet eine eigene API mit leerem Zähler.</summary>
public class RateLimitTests
{
    private static Task<HttpResponseMessage> Login(HttpClient client, string password = "falsch12345") =>
        client.PostAsJsonAsync("/api/auth/login", new { email = UserEmail, password });

    [Fact]
    public async Task Nach_zu_vielen_Fehlversuchen_ist_auch_das_richtige_Passwort_gesperrt()
    {
        using var factory = new LowLimitFactory();
        var client = factory.CreateHttpsClient();

        for (var i = 0; i < 3; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await Login(client)).StatusCode);
        var blocked = await Login(client, UserPassword);

        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
        Assert.InRange(blocked.Headers.RetryAfter!.Delta!.Value.TotalSeconds, 1, 60);
        Assert.StartsWith("Zu viele Versuche.", await ErrorOf(blocked));
    }

    [Fact]
    public async Task Nach_Ablauf_des_Zeitfensters_ist_die_Anmeldung_wieder_moeglich()
    {
        using var factory = new ShortWindowFactory();
        var client = factory.CreateHttpsClient();
        var blocked = await Login(client);
        for (var i = 0; i < 3; i++) blocked = await Login(client);
        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);

        await Task.Delay(blocked.Headers.RetryAfter!.Delta!.Value + TimeSpan.FromSeconds(0.5));

        Assert.Equal(HttpStatusCode.OK, (await Login(client, UserPassword)).StatusCode);
    }

    [Fact]
    public async Task Gefaelschter_X_Forwarded_For_umgeht_das_Limit_nicht()
    {
        using var factory = new LowLimitFactory();
        var client = factory.CreateHttpsClient();

        HttpResponseMessage last = null!;
        for (var i = 0; i < 4; i++)
        {
            client.DefaultRequestHeaders.Remove("X-Forwarded-For");
            client.DefaultRequestHeaders.Add("X-Forwarded-For", $"203.0.113.{i}");
            last = await Login(client);
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, last.StatusCode);
    }

    [Fact]
    public async Task Registrierung_hat_ein_eigenes_Limit()
    {
        using var factory = new LowLimitFactory();
        var client = factory.CreateHttpsClient();
        for (var i = 0; i < 4; i++) await Login(client);

        Task<HttpResponseMessage> Register(int i) => client.PostAsJsonAsync("/api/auth/register",
            new { firstName = "Test", lastName = "Person", email = $"limit{i}@example.com", password = "Sicher123!" });
        for (var i = 0; i < 3; i++)
            Assert.Equal(HttpStatusCode.OK, (await Register(i)).StatusCode);

        Assert.Equal(HttpStatusCode.TooManyRequests, (await Register(3)).StatusCode);
    }

    [Fact]
    public async Task Gesperrte_Antwort_ist_fuer_das_Frontend_lesbar()
    {
        using var factory = new LowLimitFactory();
        var client = factory.CreateHttpsClient();
        client.DefaultRequestHeaders.Add("Origin", "http://localhost:5173");
        for (var i = 0; i < 3; i++) await Login(client);

        var blocked = await Login(client);

        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
        Assert.Equal("http://localhost:5173", blocked.Headers.GetValues("Access-Control-Allow-Origin").Single());
    }

    [Fact]
    public async Task Ausgelieferte_Einstellung_sperrt_nach_10_Versuchen()
    {
        using var factory = new ShippedLimitFactory();
        var client = factory.CreateHttpsClient();

        for (var i = 0; i < 10; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await Login(client)).StatusCode);

        Assert.Equal(HttpStatusCode.TooManyRequests, (await Login(client)).StatusCode);
    }
}
