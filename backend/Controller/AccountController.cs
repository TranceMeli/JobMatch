using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using RefreshTokens.Api.Data;
using RefreshTokens.Api.Entities;
using RefreshTokens.Api.Models;
using RefreshTokens.Api.Services;

namespace RefreshTokens.Api.Controllers;

/// <summary>Einstellungen, Auskunft (Art. 15 und 20 DSGVO) und Löschung (Art. 17 DSGVO) für das eigene Konto.</summary>
[ApiController]
[Route("api/account")]
[Authorize]
public class AccountController(AppDbContext db, UserManager<ApplicationUser> userManager, IServiceProvider services) : ApiControllerBase
{
    [HttpPut("settings")]
    public async Task<IActionResult> SaveSettings(AccountSettingsRequest request)
    {
        await db.Users.Where(u => u.Id == UserId)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.NotifyOnMatch, request.NotifyOnMatch));
        return NoContent();
    }

    [HttpGet("export")]
    public async Task<IActionResult> Export()
    {
        var user = (await userManager.FindByIdAsync(UserId))!;
        var profile = await db.Profiles.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == UserId);
        var responses = await db.QuestionnaireResponses.AsNoTracking().Where(x => x.UserId == UserId).ToListAsync();
        var names = db.Profiles.AsNoTracking();

        var ratings = await db.Interests.AsNoTracking()
            .Where(x => x.FromUserId == UserId)
            .OrderBy(x => x.CreatedAt)
            .Select(x => new
            {
                stelle = x.Job!.Title,
                bewertet = names.Where(p => p.UserId == x.ToUserId).Select(p => p.Name).FirstOrDefault(),
                interesse = x.IsPositive,
                am = x.CreatedAt,
                match = x.IsPositive && db.Interests.Any(y =>
                    y.FromUserId == x.ToUserId && y.ToUserId == UserId && y.JobId == x.JobId && y.IsPositive),
            })
            .ToListAsync();

        var data = new
        {
            erstelltAm = DateTime.UtcNow,
            konto = new
            {
                vorname = user.FirstName,
                nachname = user.LastName,
                email = user.Email,
                rollen = await userManager.GetRolesAsync(user),
                emailBeiNeuemMatch = user.NotifyOnMatch,
            },
            profil = profile is null ? null : new { name = profile.Name, angaben = JsonSerializer.Deserialize<JsonElement>(profile.Data), geaendertAm = profile.UpdatedAt },
            frageboegen = responses.Select(r => new { jobkategorie = r.JobType, antworten = JsonSerializer.Deserialize<JsonElement>(r.AnswersJson), geaendertAm = r.UpdatedAt }),
            stellen = await db.JobPostings.AsNoTracking().Where(x => x.CompanyUserId == UserId)
                .Select(x => new { x.Title, x.JobType, x.Location, x.WorkModel, x.SalaryMin, x.SalaryMax, x.Skills, x.Tasks, x.ExperienceLevel, x.IsActive, x.CreatedAt })
                .ToListAsync(),
            bewertungen = ratings,
            blockiert = await db.Blocks.AsNoTracking().Where(x => x.BlockerId == UserId)
                .Select(x => new { name = names.Where(p => p.UserId == x.BlockedId).Select(p => p.Name).FirstOrDefault(), am = x.CreatedAt })
                .ToListAsync(),
            meldungen = await db.Reports.AsNoTracking().Where(x => x.ReporterId == UserId)
                .Select(x => new { grund = x.Reason, beschreibung = x.Description, am = x.CreatedAt })
                .ToListAsync(),
        };

        return new JsonResult(data, new JsonSerializerOptions(JsonSerializerDefaults.Web)
        {
            WriteIndented = true,
            Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping, // Umlaute lesbar; Datei, kein HTML
        });
    }

    [HttpPost("delete")]
    [EnableRateLimiting(AuthController.RateLimitPolicy)]
    public async Task<IActionResult> Delete(DeleteAccountRequest request)
    {
        var user = (await userManager.FindByIdAsync(UserId))!;
        if (!await userManager.CheckPasswordAsync(user, request.Password))
            return Invalid("Das Passwort stimmt nicht.");

        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.RefreshTokens.Where(x => x.UserId == UserId).ExecuteDeleteAsync();
        await db.QuestionnaireResponses.Where(x => x.UserId == UserId).ExecuteDeleteAsync();
        // Profil, Stellen, Bewertungen, Blockierungen und Meldungen löscht die Datenbank mit dem Konto (Cascade)
        var result = await userManager.DeleteAsync(user);
        if (!result.Succeeded)
            throw new InvalidOperationException("Das Konto konnte nicht gelöscht werden.");
        await transaction.CommitAsync();

        services.GetService<DevMailbox>()?.RemoveFor(user.Email!);
        Response.Cookies.Delete("refreshToken");
        return NoContent();
    }
}
