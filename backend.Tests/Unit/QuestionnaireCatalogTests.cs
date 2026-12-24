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

    public static TheoryData<string> OtherJobTypes => ["QA Engineer", "UX/UI Designer", "Data Analyst"];

    [Fact]
    public void Es_gibt_vier_Jobkategorien_mit_Beschreibung()
    {
        Assert.Equal([C.JuniorDeveloper, "QA Engineer", "UX/UI Designer", "Data Analyst"], C.GetJobTypes().Select(x => x.Name));
        Assert.All(C.GetJobTypes(), x => Assert.NotEmpty(x.Description));
    }

    [Theory]
    [MemberData(nameof(OtherJobTypes))]
    public void Weitere_Kategorien_behalten_Schluessel_Typ_und_Pflicht_des_Grundkatalogs(string jobType)
    {
        static IEnumerable<(string, string, bool, string)> Shape(IEnumerable<C.QuestionDefinition> questions) =>
            questions.Select(q => (q.Key, q.Type, q.Required, q.Category));

        Assert.Equal(Shape(Applicant), Shape(C.GetDefinitions(jobType, applicant: true)));
        Assert.Equal(Shape(Company), Shape(C.GetDefinitions(jobType, applicant: false)));
    }

    [Theory]
    [MemberData(nameof(OtherJobTypes))]
    public void Weitere_Kategorien_haben_eigene_Fachfragen_mit_gleichen_Optionen_auf_beiden_Seiten(string jobType)
    {
        var applicant = C.GetDefinitions(jobType, applicant: true);
        var company = C.GetDefinitions(jobType, applicant: false);

        foreach (var key in new[] { "technologies", "developmentFocus" })
        {
            Assert.NotEqual(Applicant.Single(q => q.Key == key).Options, applicant.Single(q => q.Key == key).Options);
            Assert.Equal(applicant.Single(q => q.Key == key).Options, company.Single(q => q.Key == key).Options);
        }
        Assert.Equal(applicant.Single(q => q.Key == "careerDirection").Options, company.Single(q => q.Key == "careerSupport").Options);
        Assert.Equal(applicant.Single(q => q.Key == "priorities").Options, company.Single(q => q.Key == "offers").Options);
    }

    [Theory]
    [MemberData(nameof(OtherJobTypes))]
    public void Weitere_Kategorien_enthalten_keine_Reste_aus_der_Softwareentwicklung(string jobType)
    {
        var leftovers = new[] { "Softwareentwicklung", "Entwicklerteam", "Coding", "Code", "Pair Programming", "programmier", "Junior Developer", "Feature", "technisch" };

        foreach (var q in C.GetDefinitions(jobType, applicant: true).Concat(C.GetDefinitions(jobType, applicant: false)))
        {
            // „Softwareentwicklung“ ist als Karriereziel für QA richtig
            var texts = q.Key is "careerDirection" or "careerSupport" ? [q.Text] : q.Options.Append(q.Text).Append(q.ScaleMin ?? "").Append(q.ScaleMax ?? "");
            foreach (var text in texts)
                Assert.DoesNotContain(leftovers, word => text.Contains(word, StringComparison.OrdinalIgnoreCase));
        }
    }

    [Theory]
    [InlineData("ux/ui designer", "UX/UI Designer")]
    [InlineData("UX%2FUI Designer", "UX/UI Designer")]
    [InlineData("junior developer", "Junior Developer")]
    public void Schreibweise_wird_auf_den_Katalognamen_gebracht(string input, string expected) =>
        Assert.Equal(expected, C.Normalize(input));

    [Fact]
    public void Unbekannte_Jobkategorie_wirft_KeyNotFound()
    {
        Assert.Throws<KeyNotFoundException>(() => C.EnsureJobType("Senior Astronaut"));
    }
}
