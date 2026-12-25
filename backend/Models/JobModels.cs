namespace RefreshTokens.Api.Models;

public record SaveJobRequest(
    string Title,
    string JobType,
    string Location,
    string WorkModel,
    int? SalaryMin,
    int? SalaryMax,
    IReadOnlyList<string>? Skills,
    string Tasks,
    string? ExperienceLevel = null);

public record SetJobActiveRequest(bool IsActive);

public record JobDto(
    int Id,
    string Title,
    string JobType,
    string Location,
    string WorkModel,
    int? SalaryMin,
    int? SalaryMax,
    IReadOnlyList<string> Skills,
    string Tasks,
    string? ExperienceLevel,
    bool IsActive,
    int MatchCount,
    bool HasQuestionnaire);

public record JobTypeDto(string Name, string Description);

public record ReportRequest(string TargetUserId, int? JobId, string Reason, string? Description, bool Block = false);

public record BlockRequest(string UserId);
