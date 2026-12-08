using System.Text.Json;
using backend.Tests.Support;
using RefreshTokens.Api.Entities;
using RefreshTokens.Api.Services;

namespace backend.Tests.Unit;

public class MatchingServiceTests
{
    private readonly MatchingService _service = new();

    private static QuestionnaireResponse Response(Dictionary<string, object?> answers) =>
        new() { AnswersJson = JsonSerializer.Serialize(answers), JobType = QuestionnaireCatalog.JuniorDeveloper };

    private static readonly Profile AnyProfile = new() { UserId = "x", Name = "Test", Data = "{}" };

    private MatchResult Match(Dictionary<string, object?> applicant, Dictionary<string, object?> company) =>
        _service.Calculate(AnyProfile, Response(applicant), AnyProfile, Response(company));

    [Fact]
    public void Gut_passende_Pflichtantworten_ergeben_hohen_Score()
    {
        var result = Match(Answers.ApplicantRequired(), Answers.CompanyRequired());

        Assert.InRange(result.Score, 80, 100);
        Assert.Contains("Sehr gute Übereinstimmung beim gewünschten bzw. eingesetzten Tech-Stack", result.Reasons);
    }

    [Fact]
    public void Leere_Antworten_ergeben_0_und_einen_Hinweis()
    {
        var result = Match(new(), new());

        Assert.Equal(0, result.Score);
        Assert.Equal(["Noch wenig Übereinstimmung bei den gemeinsamen Kriterien"], result.Reasons);
    }

    [Fact]
    public void Unbeantwortete_optionale_Fragen_senken_den_Score_nicht()
    {
        var onlyRequired = Match(Answers.ApplicantRequired(), Answers.CompanyRequired());

        // Nur eine Seite beantwortet die optionalen Fragen -> Kriterien werden übersprungen
        var oneSidedOptional = Match(
            Answers.Merge(Answers.ApplicantRequired(), Answers.ApplicantOptional()),
            Answers.CompanyRequired());

        Assert.Equal(onlyRequired.Score, oneSidedOptional.Score);
    }

    [Fact]
    public void Gut_passende_optionale_Antworten_halten_den_Score_hoch()
    {
        var result = Match(
            Answers.Merge(Answers.ApplicantRequired(), Answers.ApplicantOptional()),
            Answers.Merge(Answers.CompanyRequired(), Answers.CompanyOptional()));

        Assert.InRange(result.Score, 85, 100);
    }

    [Fact]
    public void Mehr_Buerotage_als_gewuenscht_senken_den_Score()
    {
        var applicant = Answers.Merge(Answers.ApplicantRequired(), new() { ["officeDays"] = "1" });
        var fits = Match(applicant, Answers.Merge(Answers.CompanyRequired(), new() { ["officeDays"] = "1" }));
        var tooMany = Match(applicant, Answers.Merge(Answers.CompanyRequired(), new() { ["officeDays"] = "5" }));

        Assert.True(tooMany.Score < fits.Score, $"{tooMany.Score} sollte kleiner sein als {fits.Score}");
    }

    [Fact]
    public void Zu_niedriges_Deutschniveau_senkt_den_Score_hoeheres_nicht()
    {
        var company = Answers.Merge(Answers.CompanyRequired(), new() { ["germanLevel"] = "B2" });
        var exact = Match(Answers.Merge(Answers.ApplicantRequired(), new() { ["germanLevel"] = "B2" }), company);
        var higher = Match(Answers.Merge(Answers.ApplicantRequired(), new() { ["germanLevel"] = "C2 / Muttersprache" }), company);
        var lower = Match(Answers.Merge(Answers.ApplicantRequired(), new() { ["germanLevel"] = "A2" }), company);

        Assert.Equal(exact.Score, higher.Score);
        Assert.True(lower.Score < exact.Score);
    }

    [Theory]
    [InlineData("Lieber nicht", "Erlaubt", "Erwünscht")]
    [InlineData("Ja, gern", "Erwünscht", "Nicht erlaubt")]
    public void KI_Tools_bevorzugen_passende_Haltung(string wish, string better, string worse)
    {
        var applicant = Answers.Merge(Answers.ApplicantRequired(), new() { ["aiTools"] = wish });
        var good = Match(applicant, Answers.Merge(Answers.CompanyRequired(), new() { ["aiTools"] = better }));
        var bad = Match(applicant, Answers.Merge(Answers.CompanyRequired(), new() { ["aiTools"] = worse }));

        Assert.True(good.Score > bad.Score);
    }

    [Fact]
    public void Gemeinsame_Themen_in_Freitexten_erscheinen_als_Begruendung()
    {
        var result = Match(Answers.ApplicantRequired(), Answers.CompanyRequired());

        Assert.Contains(result.Reasons, r => r.StartsWith("Ihr legt beide Wert auf"));
        Assert.True(result.Reasons.Count <= 3);
    }

    [Fact]
    public void Freitexte_ohne_gemeinsame_Themen_senken_den_Score()
    {
        var applicant = Answers.ApplicantRequired();
        var withThemes = Match(applicant, Answers.CompanyRequired());
        var noThemes = Match(applicant, Answers.Merge(Answers.CompanyRequired(), new()
        {
            ["juniorReason"] = "Budget vorhanden.",
            ["support"] = "Siehe Wiki.",
            ["expectations"] = "Tickets abarbeiten.",
        }));

        Assert.True(noThemes.Score < withThemes.Score);
        Assert.DoesNotContain(noThemes.Reasons, r => r.StartsWith("Ihr legt beide Wert auf"));
    }

    [Fact]
    public void Score_bleibt_zwischen_0_und_100()
    {
        var mismatch = Match(
            Answers.Merge(Answers.ApplicantRequired(), new() { ["technologies"] = new[] { "PHP" }, ["workModel"] = "Remote" }),
            Answers.Merge(Answers.CompanyRequired(), new() { ["technologies"] = new[] { "Java" }, ["workModel"] = new[] { "Vor Ort" } }));

        Assert.InRange(mismatch.Score, 0, 100);
    }
}

public class MatchingComparisonTests
{
    private readonly MatchingService _service = new();

    private static QuestionnaireResponse Response(Dictionary<string, object?> answers) =>
        new() { AnswersJson = JsonSerializer.Serialize(answers), JobType = QuestionnaireCatalog.JuniorDeveloper };

    [Fact]
    public void Vergleich_stuft_Fragen_als_passt_teilweise_weicht_ab_oder_offen_ein()
    {
        var applicant = Answers.Merge(Answers.ApplicantRequired(), new() { ["germanLevel"] = "B1", ["tools"] = new[] { "Git" } });
        var company = Answers.Merge(Answers.CompanyRequired(), new() { ["germanLevel"] = "C1", ["tools"] = new[] { "Git", "Docker" } });

        var comparison = _service.Compare(Response(applicant), Response(company));

        string Status(string topic) => comparison.Items.Single(i => i.Topic == topic).Status;
        Assert.Equal("match", Status("Technologien"));
        Assert.Equal("partial", Status("Werkzeuge"));
        Assert.Equal("mismatch", Status("Deutschniveau"));
        Assert.Equal("open", Status("Meetings"));
    }

    [Fact]
    public void Vergleich_zaehlt_alle_Kriterien_und_zeigt_beide_Antworten()
    {
        var comparison = _service.Compare(Response(Answers.ApplicantRequired()), Response(Answers.CompanyRequired()));

        Assert.Equal(comparison.Items.Count, comparison.Matching + comparison.Partial + comparison.Differing + comparison.Open);
        var focus = comparison.Items.Single(i => i.Topic == "Arbeitgeberangebot");
        Assert.Equal("Mentoring, Gutes Team", focus.ApplicantAnswer);
        Assert.Equal("Mentoring, Gutes Team", focus.CompanyAnswer);
    }

    [Fact]
    public void Score_im_Vergleich_entspricht_dem_Match_Score()
    {
        var applicant = Response(Answers.Merge(Answers.ApplicantRequired(), Answers.ApplicantOptional()));
        var company = Response(Answers.Merge(Answers.CompanyRequired(), Answers.CompanyOptional()));
        var profile = new Profile { UserId = "x", Name = "T", Data = "{}" };

        Assert.Equal(_service.Calculate(profile, applicant, profile, company).Score, _service.Compare(applicant, company).Score);
    }

    [Fact]
    public void Spiegelfragen_sind_positionsgleich_in_derselben_Kategorie()
    {
        var pairs = QuestionnaireCatalog.GetMirrorPairs(QuestionnaireCatalog.JuniorDeveloper);

        Assert.Equal(37, pairs.Count);
        Assert.All(pairs, p => Assert.Equal(p.Applicant.Category, p.Company.Category));
        Assert.All(pairs, p => Assert.Equal(p.Applicant.Type == "text", p.Company.Type == "text"));
    }
}
