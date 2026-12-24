namespace RefreshTokens.Api.Services;

public sealed record EmailMessage(string To, string Subject, string Body, string LinkLabel, string Link);

public interface IEmailSender
{
    Task SendAsync(EmailMessage message);
}

/// <summary>
/// Test-Postfach für die lokale Entwicklung: E-Mails bleiben im Arbeitsspeicher und verlassen den Rechner nie.
/// Beim Neustart ist das Postfach leer.
/// </summary>
public sealed class DevMailbox : IEmailSender
{
    public sealed record Entry(int Id, string To, string Subject, string Body, string LinkLabel, string Link, DateTime SentAt);

    private const int MaxEntries = 50;
    private readonly Lock _lock = new();
    private readonly LinkedList<Entry> _entries = new();
    private int _nextId = 1;

    public Task SendAsync(EmailMessage m)
    {
        lock (_lock)
        {
            _entries.AddFirst(new Entry(_nextId++, m.To, m.Subject, m.Body, m.LinkLabel, m.Link, DateTime.UtcNow));
            if (_entries.Count > MaxEntries) _entries.RemoveLast();
        }
        return Task.CompletedTask;
    }

    public IReadOnlyList<Entry> GetAll()
    {
        lock (_lock) return _entries.ToList();
    }

    public void RemoveFor(string address)
    {
        lock (_lock)
        {
            foreach (var entry in _entries.Where(x => string.Equals(x.To, address, StringComparison.OrdinalIgnoreCase)).ToList())
                _entries.Remove(entry);
        }
    }
}

/// <summary>Außerhalb der Entwicklung ist noch kein Versanddienst angebunden. Empfänger und Links gehören nicht ins Log.</summary>
public sealed class UnconfiguredEmailSender(ILogger<UnconfiguredEmailSender> logger) : IEmailSender
{
    public Task SendAsync(EmailMessage message)
    {
        logger.LogError("E-Mail „{Subject}“ wurde nicht verschickt: Es ist kein Versanddienst eingerichtet (IEmailSender).", message.Subject);
        return Task.CompletedTask;
    }
}

/// <summary>Baut Links ins Frontend. Der Teil nach „#“ wird nicht an Server übertragen und landet damit nicht in Logs.</summary>
public sealed class FrontendLinks(IReadOnlyList<string> allowedOrigins)
{
    public string Build(HttpRequest request, string fragment)
    {
        // Nur bekannte Herkunft verwenden, sonst ließen sich Links auf fremde Seiten unterschieben
        var origin = request.Headers.Origin.ToString();
        var baseUrl = allowedOrigins.Contains(origin) ? origin : allowedOrigins[0];
        return $"{baseUrl.TrimEnd('/')}/#{fragment}";
    }
}
