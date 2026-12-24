namespace RefreshTokens.Api.Models;

/// <param name="AccountType">„applicant“ (Standard) oder „company“</param>
public record RegisterRequest(
    string FirstName,
    string LastName,
    string Email,
    string Password,
    string? AccountType = null,
    string? CompanyName = null);

public record LoginRequest(string Email, string Password);

public record EmailRequest(string Email);

public record ConfirmEmailRequest(string UserId, string Token);

public record ResetPasswordRequest(string UserId, string Token, string NewPassword);

public record AccountSettingsRequest(bool NotifyOnMatch);

public record DeleteAccountRequest(string Password);

public record AuthResponse(
    string UserId,
    string Email,
    IEnumerable<string> Roles,
    string AccessToken,
    DateTime AccessTokenExpiresAt);
