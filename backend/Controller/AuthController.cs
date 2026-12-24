using System.IdentityModel.Tokens.Jwt;
using System.Net.Mail;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using RefreshTokens.Api.Auth;
using RefreshTokens.Api.Data;
using RefreshTokens.Api.Entities;
using RefreshTokens.Api.Models;
using RefreshTokens.Api.Services;

namespace RefreshTokens.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    public const string RateLimitPolicy = "auth";

    private readonly AppDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly ITokenService _tokenService;
    private readonly JwtSettings _jwtSettings;
    private readonly IEmailSender _email;
    private readonly FrontendLinks _links;

    public AuthController(
        AppDbContext db,
        UserManager<ApplicationUser> userManager,
        ITokenService tokenService,
        IOptions<JwtSettings> jwtSettings,
        IEmailSender email,
        FrontendLinks links)
    {
        _db = db;
        _userManager = userManager;
        _tokenService = tokenService;
        _jwtSettings = jwtSettings.Value;
        _email = email;
        _links = links;
    }

    [HttpPost("register")]
    [EnableRateLimiting(RateLimitPolicy)]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        var isCompany = request.AccountType == "company";
        if (!isCompany && request.AccountType is not (null or "applicant"))
            return BadRequest(new { error = "Wähle, ob du einen Job suchst oder ob ihr einstellt." });

        if (isCompany && string.IsNullOrWhiteSpace(request.CompanyName))
            return BadRequest(new { error = "Gib den Namen des Unternehmens ein." });

        if (!MailAddress.TryCreate(request.Email, out var address) || address.Address != request.Email)
            return BadRequest(new { error = "Gib eine gültige E-Mail-Adresse ein." });

        if (await _userManager.FindByEmailAsync(request.Email) is not null)
        {
            return BadRequest($"Email '{request.Email}' is already registered.");
        }

        var user = new ApplicationUser
        {
            FirstName = request.FirstName,
            LastName = request.LastName,
            UserName = request.Email,
            Email = request.Email,
        };

        var result = await _userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            return BadRequest(result.Errors.Select(e => e.Description));
        }

        // Die Rolle folgt nur aus der Kontoart; Admin lässt sich so nicht anfordern
        await _userManager.AddToRoleAsync(user, isCompany ? Roles.Company : Roles.User);

        if (isCompany)
        {
            _db.Profiles.Add(new Profile { UserId = user.Id, Name = request.CompanyName!.Trim(), UpdatedAt = DateTime.UtcNow });
            await _db.SaveChangesAsync();
        }

        await SendConfirmationAsync(user);
        return Ok($"User '{request.Email}' registered successfully.");
    }

    [HttpPost("login")]
    [EnableRateLimiting(RateLimitPolicy)]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null || !await _userManager.CheckPasswordAsync(user, request.Password))
        {
            return Unauthorized();
        }

        // Erst nach dem richtigen Passwort, sonst verriete die Antwort, welche Adressen registriert sind
        if (!user.EmailConfirmed)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                new { error = "Bestätige zuerst deine E-Mail-Adresse.", code = "email_unconfirmed" });
        }

        return await IssueTokensAsync(user);
    }

    [HttpPost("confirm-email")]
    [EnableRateLimiting(RateLimitPolicy)]
    public async Task<IActionResult> ConfirmEmail(ConfirmEmailRequest request)
    {
        var user = await _userManager.FindByIdAsync(request.UserId);
        if (user is { EmailConfirmed: true })
            return NoContent(); // Link doppelt geöffnet

        if (user is null || !(await _userManager.ConfirmEmailAsync(user, request.Token)).Succeeded)
            return BadRequest(new { error = InvalidLink });

        return NoContent();
    }

    /// <summary>Antwortet immer gleich, damit sich nicht herausfinden lässt, welche Adressen registriert sind.</summary>
    [HttpPost("resend-confirmation")]
    [EnableRateLimiting(RateLimitPolicy)]
    public async Task<IActionResult> ResendConfirmation(EmailRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is { EmailConfirmed: false })
            await SendConfirmationAsync(user);

        return NoContent();
    }

    /// <summary>Antwortet immer gleich, siehe <see cref="ResendConfirmation"/>.</summary>
    [HttpPost("forgot-password")]
    [EnableRateLimiting(RateLimitPolicy)]
    public async Task<IActionResult> ForgotPassword(EmailRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is not null)
        {
            var token = await _userManager.GeneratePasswordResetTokenAsync(user);
            await _email.SendAsync(new EmailMessage(
                user.Email!,
                "Passwort zurücksetzen",
                "Du hast einen Link angefordert, um dein Passwort zurückzusetzen. Er gilt 24 Stunden. Warst du das nicht, ignoriere diese E-Mail.",
                "Neues Passwort festlegen",
                _links.Build(Request, TokenFragment("passwort-zuruecksetzen", user, token))));
        }

        return NoContent();
    }

    [HttpPost("reset-password")]
    [EnableRateLimiting(RateLimitPolicy)]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request)
    {
        var user = await _userManager.FindByIdAsync(request.UserId);
        if (user is null)
            return BadRequest(new { error = InvalidLink });

        var result = await _userManager.ResetPasswordAsync(user, request.Token, request.NewPassword);
        if (!result.Succeeded)
        {
            var invalidToken = result.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.InvalidToken));
            return BadRequest(new
            {
                error = invalidToken
                    ? InvalidLink
                    : "Das Passwort braucht mindestens 8 Zeichen, Groß- und Kleinbuchstaben, eine Zahl und ein Sonderzeichen."
            });
        }

        // Der Link kam per E-Mail an, damit ist die Adresse bestätigt
        user.EmailConfirmed = true;
        await _userManager.UpdateAsync(user);

        // Überall abmelden: Wer das alte Passwort kannte, soll nicht angemeldet bleiben
        await RevokeAllActiveTokensAsync(user.Id);
        return NoContent();
    }

    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh()
    {
        if (!Request.Cookies.TryGetValue("refreshToken", out var rawToken) || string.IsNullOrEmpty(rawToken))
        {
            return Unauthorized();
        }

        var existing = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.Token == rawToken);
        if (existing is null)
        {
            return Unauthorized();
        }

        if (!existing.IsActive)
        {
            if (existing.Revoked is not null)
            {
                await RevokeAllActiveTokensAsync(existing.UserId);
            }
            Response.Cookies.Delete("refreshToken");
            return Unauthorized();
        }

        var user = await _userManager.FindByIdAsync(existing.UserId);
        if (user is null)
        {
            return Unauthorized();
        }

        var newRefreshToken = _tokenService.CreateRefreshToken();
        var refreshExpiresAt = DateTime.UtcNow.AddDays(_jwtSettings.RefreshTokenDays);

        existing.Revoked = DateTime.UtcNow;
        existing.ReplacedByToken = newRefreshToken;

        _db.RefreshTokens.Add(new RefreshToken
        {
            Token = newRefreshToken,
            UserId = user.Id,
            Created = DateTime.UtcNow,
            Expires = refreshExpiresAt,
        });
        await _db.SaveChangesAsync();

        SetRefreshCookie(newRefreshToken, refreshExpiresAt);

        var roles = await _userManager.GetRolesAsync(user);
        var (accessToken, accessExpiresAt) = _tokenService.CreateAccessToken(user, roles);

        return Ok(new AuthResponse(user.Id, user.Email!, roles, accessToken, accessExpiresAt));
    }

    [HttpPost("revoke")]
    public async Task<IActionResult> Revoke()
    {
        if (Request.Cookies.TryGetValue("refreshToken", out var rawToken) && !string.IsNullOrEmpty(rawToken))
        {
            var token = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.Token == rawToken);
            if (token is not null && token.IsActive)
            {
                token.Revoked = DateTime.UtcNow;
                await _db.SaveChangesAsync();
            }
        }

        Response.Cookies.Delete("refreshToken");
        return Ok("Refresh token revoked.");
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);

        var user = userId is null ? null : await _userManager.FindByIdAsync(userId);
        if (user is null)
        {
            return Unauthorized();
        }

        var roles = await _userManager.GetRolesAsync(user);
        return Ok(new
        {
            id = user.Id,
            email = user.Email,
            firstName = user.FirstName,
            lastName = user.LastName,
            notifyOnMatch = user.NotifyOnMatch,
            roles,
        });
    }

    private const string InvalidLink = "Dieser Link ist ungültig oder abgelaufen. Fordere einen neuen an.";

    private static string TokenFragment(string page, ApplicationUser user, string token) =>
        $"{page}?uid={Uri.EscapeDataString(user.Id)}&token={Uri.EscapeDataString(token)}";

    private async Task SendConfirmationAsync(ApplicationUser user)
    {
        var token = await _userManager.GenerateEmailConfirmationTokenAsync(user);
        await _email.SendAsync(new EmailMessage(
            user.Email!,
            "Bestätige deine E-Mail-Adresse",
            "Willkommen bei JobMatch! Bestätige deine E-Mail-Adresse, danach kannst du dich anmelden. Der Link gilt 24 Stunden.",
            "E-Mail-Adresse bestätigen",
            _links.Build(Request, TokenFragment("email-bestaetigen", user, token))));
    }

    private async Task<IActionResult> IssueTokensAsync(ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);
        var (accessToken, accessExpiresAt) = _tokenService.CreateAccessToken(user, roles);

        var refreshToken = _tokenService.CreateRefreshToken();
        var refreshExpiresAt = DateTime.UtcNow.AddDays(_jwtSettings.RefreshTokenDays);

        _db.RefreshTokens.Add(new RefreshToken
        {
            Token = refreshToken,
            UserId = user.Id,
            Created = DateTime.UtcNow,
            Expires = refreshExpiresAt,
        });
        await _db.SaveChangesAsync();

        SetRefreshCookie(refreshToken, refreshExpiresAt);

        return Ok(new AuthResponse(user.Id, user.Email!, roles, accessToken, accessExpiresAt));
    }


    private void SetRefreshCookie(string token, DateTime expiresAt)
    {
        Response.Cookies.Append("refreshToken", token, new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            SameSite = SameSiteMode.None,
            Expires = expiresAt,
            Path = "/",
        });
    }

    private async Task RevokeAllActiveTokensAsync(string userId)
    {
        var activeTokens = await _db.RefreshTokens
            .Where(t => t.UserId == userId && t.Revoked == null)
            .ToListAsync();

        foreach (var token in activeTokens)
        {
            token.Revoked = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();
    }
}
