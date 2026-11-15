using RefreshTokens.Api.Services;
using C = RefreshTokens.Api.Services.QuestionnaireCatalog;

namespace backend.Tests.Unit;

public class QuestionnaireCatalogTests
{
    private static readonly IReadOnlyList<C.QuestionDefinition> Applicant = C.GetDefinitions(C.JuniorDeveloper, applicant: true);
    private static readonly IReadOnlyList<C.QuestionDefinition> Company = C.GetDefinitions(C.JuniorDeveloper, applicant: false);

    // Paare mit unterschiedlichen Schlüsseln; alle anderen Auswahlfragen teilen den Schlüssel
    private static readonly Dictionary<string, string> RenamedPairs = new()
    {
        ["priorities"] = "offers",
        ["careerDirection"] = "careerSupport",
    };

    [Fact]
    public void Beide_Seiten_haben_37_Fragen()
    {
        Assert.Equal(37, Applicant.Count);
        Assert.Equal(37, Company.Count);
    }

    [Fact]
    public void Schluessel_sind_pro_Seite_eindeutig()
    {
        Assert.Equal(Applicant.Count, Applicant.Select(q => q.Key).Distinct().Count());
        Assert.Equal(Company.Count, Company.Select(q => q.Key).Distinct().Count());
    }

    [Fact]
    public void Jede_Auswahlfrage_hat_eine_Gegenfrage()
    {
        var companyKeys = Company.Select(q => q.Key).ToHashSet();

        foreach (var question in Applicant.Where(q => q.Type != "text"))
        {
            var counterpart = RenamedPairs.GetValueOrDefault(question.Key, question.Key);
            Assert.True(companyKeys.Contains(counterpart), $"Keine Gegenfrage für '{question.Key}'");
        }
    }

    [Fact]
    public void Kategorien_sind_auf_beiden_Seiten_gleich_und_in_derselben_Reihenfolge()
    {
        var expected = new[]
        {
            C.Categories.Tech, C.Categories.Collaboration, C.Categories.Learning, C.Categories.Conditions,
            C.Categories.Values, C.Categories.Hiring, C.Categories.Personal,
        };

        Assert.Equal(expected, Applicant.Select(q => q.Category).Distinct());
        Assert.Equal(expected, Company.Select(q => q.Category).Distinct());
    }

    [Fact]
    public void Skalenfragen_haben_Beschriftungen_und_Auswahlfragen_Optionen()
    {
        foreach (var q in Applicant.Concat(Company))
        {
            if (q.Type == "scale")
            {
                Assert.False(string.IsNullOrWhiteSpace(q.ScaleMin), $"{q.Key}: Beschriftung für 1 fehlt");
                Assert.False(string.IsNullOrWhiteSpace(q.ScaleMax), $"{q.Key}: Beschriftung für 5 fehlt");
            }
            if (q.Type is "single" or "multi")
                Assert.NotEmpty(q.Options);
        }
    }

    [Fact]
    public void Freitexte_liegen_in_der_Kategorie_Persoenlich()
    {
        Assert.All(Applicant.Concat(Company).Where(q => q.Type == "text"),
            q => Assert.Equal(C.Categories.Personal, q.Category));
    }

    [Fact]
    public void Keine_sensiblen_Fragen_nach_Art_9_DSGVO()
    {
        var forbidden = new[] { "alter", "religion", "gesundheit", "behinderung", "familienstand", "kinder", "herkunft", "schwanger" };

        foreach (var q in Applicant.Concat(Company))
            Assert.DoesNotContain(forbidden, word => q.Text.Contains(word, StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void Unbekannte_Jobkategorie_wirft_KeyNotFound()
    {
        Assert.Throws<KeyNotFoundException>(() => C.EnsureJobType("Senior Astronaut"));
    }
}
