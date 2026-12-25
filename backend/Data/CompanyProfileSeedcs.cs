using System.Text.Json;
using RefreshTokens.Api.Entities;
using RefreshTokens.Api.Services;

namespace RefreshTokens.Api.Data.SeedData;

public static class CompanyProfileSeed
{
    public const string ProfileName = "TechBau GmbH";

    public static string BuildDataJson()
    {
        var data = new Dictionary<string, object>
        {
            ["industry"] = "Software / IT",
            ["companySize"] = "11-50",
            ["locations"] = new[] { "Karlsruhe", "Remote" },
            ["remoteOptions"] = new[] { "Remote", "Hybrid" },
            ["benefits"] = new[] { "Homeoffice-Budget", "30 Tage Urlaub", "Weiterbildungsbudget" },
            ["bio"] = "Wir sind ein wachsendes Softwareunternehmen aus Karlsruhe und suchen Verstärkung für unser Produktteam.",
        };

        return JsonSerializer.Serialize(data);
    }

    public static JobPosting BuildJob(string companyUserId) => new()
    {
        CompanyUserId = companyUserId,
        Title = "Junior Frontend Developer",
        JobType = QuestionnaireCatalog.JuniorDeveloper,
        Location = "Karlsruhe",
        WorkModel = "Hybrid",
        SalaryMin = 42000,
        SalaryMax = 48000,
        ExperienceLevel = "Junior",
        Skills = ["React", "TypeScript", "Node.js"],
        Tasks = "Du entwickelst Oberflächen mit React und lernst im Produktteam mit festen Mentoren.",
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow,
    };
}