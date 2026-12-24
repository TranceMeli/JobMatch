using Microsoft.AspNetCore.Identity;

namespace RefreshTokens.Api.Entities;

public class ApplicationUser : IdentityUser
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;

    /// <summary>E-Mail bei einem neuen Match schicken.</summary>
    public bool NotifyOnMatch { get; set; } = true;
}
