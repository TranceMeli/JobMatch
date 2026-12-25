using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RefreshTokens.Api.Data;
using RefreshTokens.Api.Entities;
using RefreshTokens.Api.Models;
using RefreshTokens.Api.Services;

namespace RefreshTokens.Api.Controllers;

/// <summary>Stellen des angemeldeten Unternehmens. Bewerber sehen Stellen nur über das Matching.</summary>
[ApiController]
[Route("api/jobs")]
[Authorize(Roles = Roles.Company)]
public class JobsController(AppDbContext db) : ApiControllerBase
{
    private const int MaxSalary = 1_000_000;

    [HttpGet]
    public async Task<IActionResult> GetMine()
    {
        var jobs = await db.JobPostings.AsNoTracking()
            .Where(x => x.CompanyUserId == UserId)
            .OrderByDescending(x => x.IsActive).ThenByDescending(x => x.CreatedAt)
            .ToListAsync();

        return Ok(await ToDtosAsync(jobs));
    }

    [HttpPost]
    public async Task<IActionResult> Create(SaveJobRequest request)
    {
        if (Validate(request) is { } error) return Invalid(error);

        var job = new JobPosting { CompanyUserId = UserId, CreatedAt = DateTime.UtcNow };
        Apply(job, request);
        db.JobPostings.Add(job);
        await db.SaveChangesAsync();

        return Ok((await ToDtosAsync([job])).Single());
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, SaveJobRequest request)
    {
        var job = await FindOwnAsync(id);
        if (job is null) return Missing("Diese Stelle gibt es nicht.");
        if (Validate(request) is { } error) return Invalid(error);

        // Bewertungen beruhen auf dem Fragebogen der Kategorie
        var jobType = QuestionnaireCatalog.Normalize(request.JobType);
        if (jobType != job.JobType && await db.Interests.AnyAsync(x => x.JobId == id))
            return Conflict(new { error = "Die Jobkategorie lässt sich nicht mehr ändern, weil es schon Bewertungen gibt. Lege dafür eine neue Stelle an." });

        Apply(job, request);
        await db.SaveChangesAsync();

        return Ok((await ToDtosAsync([job])).Single());
    }

    [HttpPut("{id:int}/active")]
    public async Task<IActionResult> SetActive(int id, SetJobActiveRequest request)
    {
        var job = await FindOwnAsync(id);
        if (job is null) return Missing("Diese Stelle gibt es nicht.");

        job.IsActive = request.IsActive;
        job.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        return Ok((await ToDtosAsync([job])).Single());
    }

    private Task<JobPosting?> FindOwnAsync(int id) =>
        db.JobPostings.FirstOrDefaultAsync(x => x.Id == id && x.CompanyUserId == UserId);

    private static string? Validate(SaveJobRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Title) || r.Title.Trim().Length > 100)
            return "Gib einen Titel mit höchstens 100 Zeichen ein.";
        if (!QuestionnaireCatalog.IsKnown(r.JobType))
            return "Wähle eine Jobkategorie.";
        if (string.IsNullOrWhiteSpace(r.Location) || r.Location.Trim().Length > 100)
            return "Gib einen Standort mit höchstens 100 Zeichen ein.";
        if (!QuestionnaireCatalog.Options.WorkModels.Contains(r.WorkModel))
            return "Wähle ein Arbeitsmodell.";
        if (r.SalaryMin is < 0 or > MaxSalary || r.SalaryMax is < 0 or > MaxSalary)
            return "Gib ein realistisches Jahresgehalt ein.";
        if (r.SalaryMin > r.SalaryMax)
            return "Das Mindestgehalt darf nicht über dem Höchstgehalt liegen.";
        if (string.IsNullOrWhiteSpace(r.Tasks) || r.Tasks.Trim().Length > 2000)
            return "Beschreibe die Aufgaben mit höchstens 2000 Zeichen.";
        if (r.Skills is { Count: > 15 } || r.Skills?.Any(s => string.IsNullOrWhiteSpace(s) || s.Length > 40) == true)
            return "Gib höchstens 15 Skills mit je höchstens 40 Zeichen an.";
        if (!string.IsNullOrEmpty(r.ExperienceLevel) && !MatchFacts.ExperienceLevels.Contains(r.ExperienceLevel))
            return "Wähle ein gültiges Erfahrungslevel.";
        return null;
    }

    private static void Apply(JobPosting job, SaveJobRequest r)
    {
        job.Title = r.Title.Trim();
        job.JobType = QuestionnaireCatalog.Normalize(r.JobType);
        job.Location = r.Location.Trim();
        job.WorkModel = r.WorkModel;
        job.SalaryMin = r.SalaryMin;
        job.SalaryMax = r.SalaryMax;
        job.Skills = r.Skills?.Select(s => s.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToList() ?? [];
        job.Tasks = r.Tasks.Trim();
        job.ExperienceLevel = string.IsNullOrEmpty(r.ExperienceLevel) ? null : r.ExperienceLevel;
        job.UpdatedAt = DateTime.UtcNow;
    }

    private async Task<List<JobDto>> ToDtosAsync(List<JobPosting> jobs)
    {
        var ids = jobs.Select(x => x.Id).ToList();
        var matchCounts = await db.Interests
            .Where(x => ids.Contains(x.JobId) && x.FromUserId == UserId && x.IsPositive &&
                db.Interests.Any(y => y.JobId == x.JobId && y.FromUserId == x.ToUserId && y.ToUserId == UserId && y.IsPositive))
            .GroupBy(x => x.JobId)
            .ToDictionaryAsync(g => g.Key, g => g.Count());
        var answered = await db.QuestionnaireResponses.Where(x => x.UserId == UserId).Select(x => x.JobType).ToListAsync();

        return jobs.Select(x => new JobDto(
            x.Id, x.Title, x.JobType, x.Location, x.WorkModel, x.SalaryMin, x.SalaryMax, x.Skills, x.Tasks, x.ExperienceLevel, x.IsActive,
            matchCounts.GetValueOrDefault(x.Id), answered.Contains(x.JobType))).ToList();
    }
}
