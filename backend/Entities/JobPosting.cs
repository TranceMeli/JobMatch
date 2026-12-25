namespace RefreshTokens.Api.Entities;

/// <summary>Konkrete Stelle eines Unternehmens. Die Jobkategorie bestimmt den Fragebogen für das Matching.</summary>
public class JobPosting
{
    public int Id { get; set; }
    public string CompanyUserId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string JobType { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string WorkModel { get; set; } = string.Empty;
    public int? SalaryMin { get; set; }
    public int? SalaryMax { get; set; }
    public string? ExperienceLevel { get; set; }
    public List<string> Skills { get; set; } = [];
    public string Tasks { get; set; } = string.Empty;

    /// <summary>Pausierte Stellen sehen Bewerber nicht, bestehende Matches bleiben.</summary>
    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
