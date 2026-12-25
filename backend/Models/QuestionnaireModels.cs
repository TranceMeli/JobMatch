namespace RefreshTokens.Api.Models;

public record QuestionnaireQuestionDto(
    string Key,
    string Text,
    string Type,
    IReadOnlyList<string> Options,
    bool Required,
    string Category,
    string? ScaleMin,
    string? ScaleMax);

public record QuestionnaireResponseSummaryDto(
    string JobType,
    DateTime UpdatedAt);

public record SaveQuestionnaireRequest(
    Dictionary<string, object?> Answers);

/// <param name="TargetUserId">Nur für Unternehmen nötig; bei Bewerbern steht das Unternehmen durch die Stelle fest</param>
public record SaveInterestRequest(
    int JobId,
    string? TargetUserId,
    bool Positive);

public record MatchCandidateDto(
    string UserId,
    int JobId,
    string Name,
    string Title,
    string Location,
    string? WorkModel,
    int? SalaryMin,
    int? SalaryMax,
    IReadOnlyList<string> Tags,
    string Description,
    string JobType,
    string? ExperienceLevel,
    int MatchScore,
    IReadOnlyList<string> MatchReasons,
    int ComparedCriteria,
    int TotalCriteria,
    IReadOnlyList<string> Hints,
    IReadOnlyList<MustConflictDto> MustConflicts);

/// <summary>Nicht erfülltes Muss aus Sicht der aufrufenden Person.</summary>
/// <param name="OwnMust">true: eigenes Muss, false: Muss der Gegenseite</param>
/// <param name="OtherAnswer">Vor einem Match nur, was ohnehin in der Stelle steht, sonst null</param>
public record MustConflictDto(
    string Topic,
    bool OwnMust,
    string? OwnAnswer,
    string? OtherAnswer);

public record MatchDto(
    string UserId,
    int JobId,
    string JobTitle,
    string Name,
    string Title,
    string Location,
    string JobType,
    int MatchScore,
    IReadOnlyList<string> MatchReasons,
    string? Email,
    string? LinkedIn,
    bool IsNew);

public record MirrorPairDto(
    string Category,
    QuestionnaireQuestionDto Applicant,
    QuestionnaireQuestionDto Company);
