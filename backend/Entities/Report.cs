namespace RefreshTokens.Api.Entities;

public class Report
{
    public int Id { get; set; }
    public string ReporterId { get; set; } = string.Empty;
    public string TargetUserId { get; set; } = string.Empty;
    public int? JobId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
