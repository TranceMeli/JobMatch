using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RefreshTokens.Api.Data;
using RefreshTokens.Api.Entities;
using RefreshTokens.Api.Models;

namespace RefreshTokens.Api.Controllers;

/// <summary>Melden und Blockieren.</summary>
[ApiController]
[Route("api/safety")]
[Authorize]
public class SafetyController(AppDbContext db) : ApiControllerBase
{
    public static readonly string[] Reasons =
    [
        "Falsche oder irreführende Angaben",
        "Beleidigend oder diskriminierend",
        "Spam oder Betrug",
        "Etwas anderes",
    ];

    [HttpPost("reports")]
    public async Task<IActionResult> Report(ReportRequest request)
    {
        if (!Reasons.Contains(request.Reason)) return Invalid("Wähle aus, was das Problem ist.");
        if (request.Description?.Length > 1000) return Invalid("Die Beschreibung darf höchstens 1000 Zeichen lang sein.");
        if (await CheckTargetAsync(request.TargetUserId) is { } error) return error;
        if (request.JobId is { } jobId && !await db.JobPostings.AnyAsync(x =>
                x.Id == jobId && (x.CompanyUserId == request.TargetUserId || x.CompanyUserId == UserId)))
            return Missing("Diese Stelle gibt es nicht.");

        db.Reports.Add(new Report
        {
            ReporterId = UserId,
            TargetUserId = request.TargetUserId,
            JobId = request.JobId,
            Reason = request.Reason,
            Description = request.Description?.Trim() ?? string.Empty,
            CreatedAt = DateTime.UtcNow,
        });
        if (request.Block) await AddBlockAsync(request.TargetUserId);
        await db.SaveChangesAsync();

        return NoContent();
    }

    [HttpGet("blocks")]
    public async Task<IActionResult> GetBlocks() =>
        Ok(await db.Blocks
            .Where(x => x.BlockerId == UserId)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new
            {
                userId = x.BlockedId,
                name = db.Profiles.Where(p => p.UserId == x.BlockedId).Select(p => p.Name).FirstOrDefault() ?? "Ohne Namen",
            })
            .ToListAsync());

    [HttpPost("blocks")]
    public async Task<IActionResult> Block(BlockRequest request)
    {
        if (await CheckTargetAsync(request.UserId) is { } error) return error;

        await AddBlockAsync(request.UserId);
        await db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Beide sehen sich wieder. Ein aufgelöstes Match kommt nicht zurück.</summary>
    [HttpDelete("blocks/{userId}")]
    public async Task<IActionResult> Unblock(string userId)
    {
        var deleted = await db.Blocks.Where(x => x.BlockerId == UserId && x.BlockedId == userId).ExecuteDeleteAsync();
        return deleted == 0 ? Missing("Diese Blockierung gibt es nicht.") : NoContent();
    }

    private async Task<IActionResult?> CheckTargetAsync(string targetUserId)
    {
        if (targetUserId == UserId) return Invalid("Das ist dein eigenes Konto.");
        return await db.Users.AnyAsync(x => x.Id == targetUserId) ? null : Missing("Profil nicht gefunden.");
    }

    private async Task AddBlockAsync(string blockedId)
    {
        if (await db.Blocks.AnyAsync(x => x.BlockerId == UserId && x.BlockedId == blockedId)) return;

        db.Blocks.Add(new Block { BlockerId = UserId, BlockedId = blockedId, CreatedAt = DateTime.UtcNow });
        // Bewertungen in beide Richtungen entfernen, damit löst sich auch ein Match auf
        db.Interests.RemoveRange(db.Interests.Where(x =>
            (x.FromUserId == UserId && x.ToUserId == blockedId) || (x.FromUserId == blockedId && x.ToUserId == UserId)));
    }
}
