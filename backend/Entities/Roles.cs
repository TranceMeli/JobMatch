namespace RefreshTokens.Api.Entities;

public static class Roles
{
    /// <summary>Betreiber der Plattform. Wird nie bei der Registrierung vergeben.</summary>
    public const string Admin = "Admin";

    /// <summary>Bewerberin oder Bewerber.</summary>
    public const string User = "User";

    /// <summary>Unternehmen, das Stellen ausschreibt.</summary>
    public const string Company = "Company";

    public static readonly string[] All = [Admin, User, Company];
}
