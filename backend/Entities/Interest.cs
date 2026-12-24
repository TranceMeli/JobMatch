namespace RefreshTokens.Api.Entities;

/// <summary>Bewertung für eine Stelle: Bewerber → Unternehmen oder Unternehmen → Bewerber. Beide positiv = Match.</summary>
public class Interest
{
    public int Id { get; set; }
    public string FromUserId { get; set; } = string.Empty;
    public string ToUserId { get; set; } = string.Empty;
    public int JobId { get; set; }
    public JobPosting? Job { get; set; }
    public bool IsPositive { get; set; }
    public DateTime CreatedAt { get; set; }

    /// <summary>Wann der Absender das Match in seiner Liste gesehen hat; null = noch neu.</summary>
    public DateTime? MatchSeenAt { get; set; }
}
