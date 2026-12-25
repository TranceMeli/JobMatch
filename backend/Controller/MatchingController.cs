using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RefreshTokens.Api.Data;
using RefreshTokens.Api.Entities;
using RefreshTokens.Api.Models;
using RefreshTokens.Api.Services;

namespace RefreshTokens.Api.Controllers;

/// <summary>
/// Matching pro Stelle: Bewerber bewerten Stellen, Unternehmen bewerten Bewerber für eine ihrer Stellen.
/// Die Antworten im Fragebogen gelten pro Jobkategorie.
/// </summary>
[ApiController]
[Route("api/matching")]
[Authorize]
public class MatchingController(
    AppDbContext db,
    UserManager<ApplicationUser> userManager,
    MatchingService matchingService,
    IEmailSender email,
    FrontendLinks links) : ApiControllerBase
{
    private const string QuestionnaireMissing = "Bitte beantworte zuerst den Fragebogen für diese Jobkategorie.";

    /// <summary>Bewerber fragen mit <paramref name="jobType"/> nach Stellen, Unternehmen mit <paramref name="jobId"/> nach Bewerbern.</summary>
    [HttpGet("candidates")]
    public async Task<IActionResult> GetCandidates([FromQuery] string? jobType, [FromQuery] int? jobId)
    {
        if (!await db.Profiles.AnyAsync(x => x.UserId == UserId))
            return Invalid("Bitte erstelle zuerst dein Profil.");

        return IsApplicant ? await GetJobsForApplicantAsync(jobType) : await GetApplicantsForJobAsync(jobId);
    }

    private async Task<IActionResult> GetJobsForApplicantAsync(string? jobType)
    {
        if (!QuestionnaireCatalog.IsKnown(jobType))
            return Missing(QuestionnaireCatalog.UnknownMessage(jobType));

        var category = QuestionnaireCatalog.Normalize(jobType!);
        var own = await FindResponseAsync(UserId, category);
        if (own is null) return Invalid(QuestionnaireMissing);

        var ownProfile = await ProfileDataAsync(UserId);
        var hidden = HiddenUserIds();
        var rated = db.Interests.Where(x => x.FromUserId == UserId).Select(x => x.JobId);
        var rows = await (
            from job in db.JobPostings
            where job.JobType == category && job.IsActive && !hidden.Contains(job.CompanyUserId) && !rated.Contains(job.Id)
            join profile in db.Profiles on job.CompanyUserId equals profile.UserId
            join response in db.QuestionnaireResponses on
                new { UserId = job.CompanyUserId, job.JobType } equals new { response.UserId, response.JobType }
            select new { job, profile.Name, response }).AsNoTracking().ToListAsync();

        return Ok(rows
            .Select(x =>
            {
                var facts = MatchFacts.From(ownProfile, x.job);
                var score = matchingService.Calculate(own, ForJob(x.response, x.job), facts);
                return new MatchCandidateDto(
                    x.job.CompanyUserId, x.job.Id, x.Name, x.job.Title, x.job.Location, x.job.WorkModel, x.job.SalaryMin, x.job.SalaryMax,
                    x.job.Skills, x.job.Tasks, category, x.job.ExperienceLevel,
                    score.Score, score.Reasons, score.Compared, score.Total, HintsFor(facts), ConflictsFor(score));
            })
            .OrderBy(x => x.MustConflicts.Count > 0).ThenByDescending(x => x.MatchScore) // nicht erfülltes Muss ans Ende
            .ToList());
    }

    private async Task<IActionResult> GetApplicantsForJobAsync(int? jobId)
    {
        var job = await db.JobPostings.AsNoTracking().FirstOrDefaultAsync(x => x.Id == jobId && x.CompanyUserId == UserId);
        if (job is null) return Missing("Diese Stelle gibt es nicht.");
        if (!job.IsActive) return Invalid("Diese Stelle ist pausiert. Aktiviere sie, um Bewerber zu sehen.");

        var own = await FindResponseAsync(UserId, job.JobType);
        if (own is null) return Invalid(QuestionnaireMissing);

        var hidden = HiddenUserIds();
        var rated = db.Interests.Where(x => x.FromUserId == UserId && x.JobId == job.Id).Select(x => x.ToUserId);
        var applicants = UsersInRole(Roles.User);
        var rows = await (
            from response in db.QuestionnaireResponses
            where response.JobType == job.JobType && applicants.Contains(response.UserId) &&
                !hidden.Contains(response.UserId) && !rated.Contains(response.UserId)
            join profile in db.Profiles on response.UserId equals profile.UserId
            select new { response, profile }).AsNoTracking().ToListAsync();

        var company = ForJob(own, job);
        return Ok(rows
            .Select(x =>
            {
                var data = ParseObject(x.profile.Data);
                var title = GetString(data, "desiredPosition");
                var facts = MatchFacts.From(x.profile.Data, job);
                var score = matchingService.Calculate(x.response, company, facts);
                return new MatchCandidateDto(
                    x.profile.UserId, job.Id, x.profile.Name, title.Length > 0 ? title : job.JobType, GetString(data, "location"), null, null, null,
                    GetStrings(data, "skills"), GetString(data, "bio"), job.JobType, null,
                    score.Score, score.Reasons, score.Compared, score.Total, HintsFor(facts), ConflictsFor(score));
            })
            .OrderBy(x => x.MustConflicts.Count > 0).ThenByDescending(x => x.MatchScore) // nicht erfülltes Muss ans Ende
            .ToList());
    }

    [HttpPost("interest")]
    public async Task<IActionResult> SetInterest([FromBody] SaveInterestRequest request)
    {
        var job = await db.JobPostings.FindAsync(request.JobId);
        if (job is null || (!IsApplicant && job.CompanyUserId != UserId))
            return Missing("Diese Stelle gibt es nicht.");

        var targetId = IsApplicant ? job.CompanyUserId : request.TargetUserId;
        if (string.IsNullOrEmpty(targetId)) return Invalid("Es fehlt, wen du bewertest.");
        if (targetId == UserId) return Invalid("Du kannst kein Interesse an deinem eigenen Profil speichern.");

        // Bewerber dürfen über die Stelle nur deren Unternehmen bewerten, Unternehmen nur Bewerber
        var validTarget = IsApplicant
            ? request.TargetUserId is null || request.TargetUserId == targetId
            : await UsersInRole(Roles.User).ContainsAsync(targetId);
        if (!validTarget) return Invalid("Nur Bewerber und Unternehmen können miteinander gematcht werden.");

        if (await HiddenUserIds().ContainsAsync(targetId)) return Missing("Profil nicht gefunden.");
        if (!job.IsActive) return Conflict(new { error = "Diese Stelle ist gerade pausiert." });

        var own = await FindResponseAsync(UserId, job.JobType);
        var other = await FindResponseAsync(targetId, job.JobType);
        if (own is null || other is null)
            return Invalid("Für beide Seiten muss zuerst der passende Fragebogen beantwortet werden.");

        var interest = await db.Interests.FirstOrDefaultAsync(x => x.FromUserId == UserId && x.ToUserId == targetId && x.JobId == job.Id);
        var wasPositive = interest?.IsPositive == true;
        if (interest is null)
        {
            interest = new Interest { FromUserId = UserId, ToUserId = targetId, JobId = job.Id };
            db.Interests.Add(interest);
        }
        interest.IsPositive = request.Positive;
        interest.CreatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        var matched = request.Positive && await IsLikedByAsync(targetId, job.Id);
        if (matched && !wasPositive) await NotifyAsync(targetId, job);

        var score = matched ? CalculateFor(own, other, job, await ProfileDataAsync(IsApplicant ? UserId : targetId)) : null;
        return Ok(new
        {
            matched,
            jobId = job.Id,
            matchScore = score?.Score,
            matchReasons = score?.Reasons ?? [],
        });
    }

    [HttpDelete("interest")]
    public async Task<IActionResult> UndoInterest([FromQuery] string targetUserId, [FromQuery] int jobId)
    {
        var interest = await db.Interests
            .FirstOrDefaultAsync(x => x.FromUserId == UserId && x.ToUserId == targetUserId && x.JobId == jobId);
        if (interest is null) return Missing("Diese Bewertung wurde nicht gefunden.");

        // Ein bestehendes Match wird nicht stillschweigend aufgelöst
        if (interest.IsPositive && await IsLikedByAsync(targetUserId, jobId))
            return Conflict(new { error = "Aus dieser Bewertung ist bereits ein Match entstanden." });

        db.Interests.Remove(interest);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("matches")]
    public async Task<IActionResult> GetMatches()
    {
        var ownProfile = await ProfileDataAsync(UserId);
        var rows = await (
            from interest in OwnMatches()
            join profile in db.Profiles on interest.ToUserId equals profile.UserId
            join user in db.Users on interest.ToUserId equals user.Id
            join other in db.QuestionnaireResponses on
                new { UserId = interest.ToUserId, interest.Job!.JobType } equals new { other.UserId, other.JobType }
            join own in db.QuestionnaireResponses on
                new { interest.Job!.JobType, UserId = interest.FromUserId } equals new { own.JobType, own.UserId }
            select new { interest.MatchSeenAt, job = interest.Job!, profile, user.Email, other, own }).AsNoTracking().ToListAsync();

        return Ok(rows
            .Select(x =>
            {
                var score = CalculateFor(x.own, x.other, x.job, IsApplicant ? ownProfile : x.profile.Data);
                var data = ParseObject(x.profile.Data);
                var title = IsApplicant ? x.job.Title : GetString(data, "desiredPosition");
                var linkedIn = IsApplicant ? null : GetString(data, "linkedinUrl");
                return new MatchDto(
                    x.profile.UserId,
                    x.job.Id,
                    x.job.Title,
                    x.profile.Name,
                    title.Length > 0 ? title : x.job.JobType,
                    IsApplicant ? x.job.Location : GetString(data, "location"),
                    x.job.JobType,
                    score.Score,
                    score.Reasons,
                    x.Email,
                    linkedIn,
                    x.MatchSeenAt is null);
            })
            .OrderByDescending(x => x.IsNew).ThenByDescending(x => x.MatchScore)
            .ToList());
    }

    /// <summary>Markiert alle Matches als gesehen, sobald die Match-Liste geöffnet wurde.</summary>
    [HttpPost("matches/seen")]
    public async Task<IActionResult> MarkMatchesSeen()
    {
        await OwnMatches().Where(x => x.MatchSeenAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.MatchSeenAt, DateTime.UtcNow));
        return NoContent();
    }

    /// <summary>
    /// Antworten Frage für Frage vergleichen. Aus Datenschutzgründen nur bei gegenseitigem Match:
    /// vorher sieht niemand die einzelnen Antworten der Gegenseite.
    /// </summary>
    [HttpGet("compare")]
    public async Task<IActionResult> Compare([FromQuery] string targetUserId, [FromQuery] int jobId)
    {
        var job = await OwnMatches().Where(x => x.ToUserId == targetUserId && x.JobId == jobId)
            .Select(x => x.Job!).AsNoTracking().FirstOrDefaultAsync();
        if (job is null) return Missing("Ein Vergleich ist erst nach einem gegenseitigen Match möglich.");

        var own = await FindResponseAsync(UserId, job.JobType);
        var other = await FindResponseAsync(targetUserId, job.JobType);
        if (own is null || other is null) return Missing("Für beide Seiten muss der Fragebogen beantwortet sein.");

        var facts = MatchFacts.From(await ProfileDataAsync(IsApplicant ? UserId : targetUserId), job);
        var comparison = IsApplicant
            ? matchingService.Compare(own, ForJob(other, job), facts)
            : matchingService.Compare(other, ForJob(own, job), facts);

        // Aus Sicht der aufrufenden Person: "ownAnswer" = eigene Antwort
        var items = comparison.Items
            .Select(x => new
            {
                x.Category,
                x.Topic,
                ownAnswer = IsApplicant ? x.ApplicantAnswer : x.CompanyAnswer,
                otherAnswer = IsApplicant ? x.CompanyAnswer : x.ApplicantAnswer,
                x.Status,
                x.Weight,
                ownMust = IsApplicant ? x.ApplicantMust : x.CompanyMust,
                otherMust = IsApplicant ? x.CompanyMust : x.ApplicantMust
            })
            .ToList();

        return Ok(new
        {
            jobType = job.JobType,
            score = comparison.Score,
            matching = comparison.Matching,
            partial = comparison.Partial,
            differing = comparison.Differing,
            open = comparison.Open,
            commonThemes = comparison.CommonThemes,
            items
        });
    }

    // ---- Abfragen ----

    private Task<QuestionnaireResponse?> FindResponseAsync(string userId, string jobType) =>
        db.QuestionnaireResponses.AsNoTracking().FirstOrDefaultAsync(x => x.UserId == userId && x.JobType == jobType);

    /// <summary>Profilangaben als JSON; ohne Profil ein leeres Objekt.</summary>
    private async Task<string> ProfileDataAsync(string userId) =>
        await db.Profiles.Where(x => x.UserId == userId).Select(x => x.Data).FirstOrDefaultAsync() ?? "{}";

    /// <summary>Blockierungen wirken in beide Richtungen.</summary>
    private IQueryable<string> HiddenUserIds()
    {
        var userId = UserId;
        return db.Blocks
            .Where(x => x.BlockerId == userId || x.BlockedId == userId)
            .Select(x => x.BlockerId == userId ? x.BlockedId : x.BlockerId);
    }

    private IQueryable<string> UsersInRole(string role) =>
        from userRole in db.UserRoles
        join r in db.Roles on userRole.RoleId equals r.Id
        where r.Name == role
        select userRole.UserId;

    private Task<bool> IsLikedByAsync(string otherUserId, int jobId) =>
        db.Interests.AnyAsync(x => x.FromUserId == otherUserId && x.ToUserId == UserId && x.JobId == jobId && x.IsPositive);

    private IQueryable<Interest> OwnMatches()
    {
        var userId = UserId;
        return db.Interests.Where(x => x.FromUserId == userId && x.IsPositive &&
            db.Interests.Any(y => y.FromUserId == x.ToUserId && y.ToUserId == userId && y.JobId == x.JobId && y.IsPositive));
    }

    // ---- Score und Benachrichtigung ----

    private MatchResult CalculateFor(QuestionnaireResponse own, QuestionnaireResponse other, JobPosting job, string applicantProfile)
    {
        var facts = MatchFacts.From(applicantProfile, job);
        return IsApplicant
            ? matchingService.Calculate(own, ForJob(other, job), facts)
            : matchingService.Calculate(other, ForJob(own, job), facts);
    }

    /// <summary>Was bei den Eckdaten nicht ganz passt. Unternehmen erfahren vor einem Match nicht, wie hoch der Gehaltswunsch ist.</summary>
    private List<string> HintsFor(MatchFacts facts)
    {
        var hints = new List<string>();
        if (facts.Salary < 1)
            hints.Add(IsApplicant
                ? $"Dein Gehaltswunsch liegt {MatchFacts.Euro(facts.SalaryGap!.Value)} über der Spanne"
                : facts.Salary > 0 ? "Das Gehalt passt nur teilweise" : "Das Gehalt passt nicht");
        if (facts.Location < 1)
            hints.Add(IsApplicant ? "Die Stelle ist nicht an deinem Standort" : "Der Standort weicht ab");
        if (facts.Experience < 1)
            hints.Add("Das Erfahrungslevel weicht ab");
        return hints;
    }

    /// <summary>
    /// Einzelne Antworten der Gegenseite bleiben bis zum Match verborgen. Ausnahme: das Arbeitsmodell steht in der Stelle.
    /// </summary>
    private List<MustConflictDto> ConflictsFor(MatchResult result) => result.Conflicts
        .Select(x => new MustConflictDto(
            x.Topic,
            IsApplicant ? x.ApplicantMust : x.CompanyMust,
            IsApplicant ? x.ApplicantAnswer : x.CompanyAnswer,
            IsApplicant && x.Key == "workModel" ? x.CompanyAnswer : null))
        .ToList();

    /// <summary>Beim Arbeitsmodell zählt die Angabe der Stelle, nicht die allgemeine Antwort im Fragebogen.</summary>
    private static QuestionnaireResponse ForJob(QuestionnaireResponse companyResponse, JobPosting job)
    {
        var answers = ParseObject(companyResponse.AnswersJson);
        answers["workModel"] = JsonSerializer.SerializeToElement(new[] { job.WorkModel });
        return new QuestionnaireResponse
        {
            UserId = companyResponse.UserId,
            JobType = companyResponse.JobType,
            AnswersJson = JsonSerializer.Serialize(answers),
        };
    }

    private async Task NotifyAsync(string recipientId, JobPosting job)
    {
        var recipient = await userManager.FindByIdAsync(recipientId);
        if (recipient is not { NotifyOnMatch: true }) return;

        var ownName = await db.Profiles.Where(x => x.UserId == UserId).Select(x => x.Name).FirstOrDefaultAsync();
        await email.SendAsync(new EmailMessage(
            recipient.Email!,
            $"Neues Match mit {ownName}",
            $"Ihr habt beide Interesse gezeigt, es geht um die Stelle „{job.Title}“. Der Kontakt ist jetzt freigeschaltet. " +
            "Diese E-Mails kannst du unter „Daten und Konto“ abschalten.",
            "Match ansehen",
            links.Build(Request, "matches")));
    }

    // ---- Profilangaben lesen ----

    private static Dictionary<string, JsonElement> ParseObject(string json) =>
        JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(json) ?? [];

    private static string GetString(Dictionary<string, JsonElement> data, string key) =>
        data.TryGetValue(key, out var element) && element.ValueKind == JsonValueKind.String
            ? element.GetString()!.Trim()
            : string.Empty;

    private static List<string> GetStrings(Dictionary<string, JsonElement> data, string key)
    {
        if (!data.TryGetValue(key, out var element) || element.ValueKind != JsonValueKind.Array)
            return [];

        return element.EnumerateArray()
            .Where(x => x.ValueKind == JsonValueKind.String)
            .Select(x => x.GetString()!.Trim())
            .Where(x => x.Length > 0)
            .ToList();
    }
}
