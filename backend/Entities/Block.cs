namespace RefreshTokens.Api.Entities;

/// <summary>Beide Seiten sehen sich nicht mehr, egal wer blockiert hat.</summary>
public class Block
{
    public int Id { get; set; }
    public string BlockerId { get; set; } = string.Empty;
    public string BlockedId { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
