using System.Text.Json;
using backend.Tests.Support;
using RefreshTokens.Api.Entities;
using RefreshTokens.Api.Services;
using O = RefreshTokens.Api.Services.QuestionnaireCatalog.Options;

namespace backend.Tests.Unit;

public class MatchingServiceTests
{
    private readonly MatchingService _service = new();

    private static QuestionnaireResponse Response(Dictionary<string, object?> answers) =>
        new() { AnswersJson = JsonSerializer.Serialize(answers), JobType = QuestionnaireCatalog.JuniorDeveloper };


    private MatchResult Match(Dictionary<string, object?> applicant, Dictionary<string, object?> company) =>
        _service.Calculate(Response(applicant), Response(company));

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

    /// <summary>Score mit abweichenden Antworten gegenüber den passenden Pflichtantworten.</summary>
    private int ScoreWith(Dictionary<string, object?>? applicant = null, Dictionary<string, object?>? company = null) => Match(
        Answers.Merge(Answers.ApplicantRequired(), applicant ?? new()),
        Answers.Merge(Answers.CompanyRequired(), company ?? new())).Score;

    [Fact]
    public void Breite_Interessen_und_zusaetzliche_Angebote_senken_den_Score_nicht()
    {
        var exact = ScoreWith();

        Assert.Equal(exact, ScoreWith(applicant: new() { ["technologies"] = O.Technologies, ["developmentFocus"] = O.DevelopmentFocus }));
        Assert.Equal(exact, ScoreWith(company: new() { ["offers"] = O.Priorities, ["careerSupport"] = O.CareerDirections }));
    }

    [Fact]
    public void Benachbarte_Antworten_bekommen_Teilpunkte()
    {
        int Style(string company) => ScoreWith(new() { ["teamStyle"] = "Überwiegend im Team" }, new() { ["teamStyle"] = company });
        int Model(string company) => ScoreWith(new() { ["workModel"] = "Remote" }, new() { ["workModel"] = new[] { company } });

        Assert.True(Style("Überwiegend im Team") > Style("Mischung aus beidem"));
        Assert.True(Style("Mischung aus beidem") > Style("Überwiegend selbstständig"));
        Assert.True(Model("Remote") > Model("Hybrid"));
        Assert.True(Model("Hybrid") > Model("Vor Ort"));
    }

    [Theory]
    [InlineData("skillLevel", "Eigene Projekte", "Grundlagen", "Berufserfahrung")]
    [InlineData("flexibility", "Frei einteilbar", "Frei einteilbar", "Feste Zeiten")]
    [InlineData("travel", "Selten", "Nie", "Wöchentlich")]
    [InlineData("errorCulture", 5, 5, 1)]
    [InlineData("taskClarity", 5, 5, 1)]
    [InlineData("salaryGrowth", 5, "Ja", "Nein")]
    [InlineData("customerContact", 1, 1, 5)]
    public void Neue_Fragen_wirken_auf_den_Score(string key, object wish, object fits, object differs) =>
        Assert.True(ScoreWith(new() { [key] = wish }, new() { [key] = fits }) > ScoreWith(new() { [key] = wish }, new() { [key] = differs }));

    [Fact]
    public void Vertragsart_passt_wenn_sie_unter_den_angebotenen_ist()
    {
        int Score(params string[] offered) => ScoreWith(new() { ["contractType"] = "Unbefristet" }, new() { ["contractType"] = offered });

        Assert.True(Score("Befristet", "Unbefristet") > Score("Praktikum"));
    }

    [Fact]
    public void Datenbasis_zaehlt_nur_Kriterien_mit_Angaben_beider_Seiten()
    {
        var result = Match(Answers.Merge(Answers.ApplicantRequired(), new() { ["travel"] = "Nie" }), Answers.CompanyRequired());

        Assert.Equal(8, result.Compared); // acht Auswahl-Pflichtfragen
        Assert.Equal(40, result.Total);
    }

    [Fact]
    public void Muss_wird_nur_bei_echter_Abweichung_gemeldet()
    {
        MatchResult With(object companyModel, params string[] musts) => Match(
            Answers.Merge(Answers.ApplicantRequired(), new() { ["travel"] = "Nie", ["mustHaves"] = musts }),
            Answers.Merge(Answers.CompanyRequired(), new() { ["workModel"] = companyModel }));

        var conflict = Assert.Single(With(new[] { "Vor Ort" }, "workModel", "travel").Conflicts); // Reisen: Gegenseite offen
        Assert.Equal(("Arbeitsmodell", true, false, "Hybrid", "Vor Ort"),
            (conflict.Topic, conflict.ApplicantMust, conflict.CompanyMust, conflict.ApplicantAnswer, conflict.CompanyAnswer));
        Assert.Empty(With(new[] { "Hybrid" }, "workModel").Conflicts);
        Assert.Empty(With(new[] { "Vor Ort" }).Conflicts);
    }
}

public class MatchFactsTests
{
    private static MatchFacts Facts(object? profile = null, string workModel = "Hybrid", int? min = 42000, int? max = 48000, string location = "Karlsruhe") =>
        MatchFacts.From(JsonSerializer.Serialize(profile ?? new { }), new JobPosting
        {
            Location = location, WorkModel = workModel, SalaryMin = min, SalaryMax = max,
            Skills = ["React", "TypeScript", "Node.js"], ExperienceLevel = "Junior",
        });

    [Theory]
    [InlineData("48000", 1)]
    [InlineData("40.000", 1)] // weniger als geboten passt auch
    [InlineData("57600", 0)] // 20 % darüber
    [InlineData("90000", 0)]
    public void Gehalt_zaehlt_gegen_das_Ende_der_Spanne(string wish, double expected) =>
        Assert.Equal(expected, Facts(new { salaryExpectation = wish }).Salary!.Value, 3);

    [Fact]
    public void Gehalt_knapp_ueber_der_Spanne_passt_nur_teilweise()
    {
        var facts = Facts(new { salaryExpectation = "50000" });

        Assert.InRange(facts.Salary!.Value, 0.4, 0.74);
        Assert.Equal(2000, facts.SalaryGap);
        Assert.Equal("42.000–48.000 €", facts.SalaryOfferText);
    }

    [Theory]
    [InlineData("", 42000, 48000)]
    [InlineData("nach Absprache", 42000, 48000)]
    [InlineData("50", 42000, 48000)] // kein Jahresgehalt
    [InlineData("50000", null, null)]
    [InlineData("50000", 42000, null)] // „ab 42.000 €“ lässt offen, wie viel möglich ist
    public void Gehalt_ohne_vergleichbare_Angabe_zaehlt_nicht(string wish, int? min, int? max) =>
        Assert.Null(Facts(new { salaryExpectation = wish }, min: min, max: max).Salary);

    [Theory]
    [InlineData("karlsruhe", "Hybrid", 1d)]
    [InlineData("76131 Karlsruhe", "Vor Ort", 1d)]
    [InlineData("Berlin", "Hybrid", 0d)]
    [InlineData("Berlin", "Remote", null)]
    [InlineData("", "Hybrid", null)]
    public void Ort_zaehlt_nur_wenn_man_vor_Ort_sein_muss(string location, string workModel, double? expected) =>
        Assert.Equal(expected, Facts(new { location }, workModel).Location);

    [Fact]
    public void Skills_und_Erfahrung_kennen_Teilpunkte()
    {
        Assert.Equal(0.6, Facts(new { skills = new[] { "react", "CSS" } }).Skills!.Value, 3);
        Assert.Equal(0, Facts(new { skills = new[] { "COBOL" } }).Skills);
        Assert.Null(Facts().Skills);
        Assert.Equal(1, Facts(new { experienceLevel = "Junior" }).Experience);
        Assert.Equal(0.5, Facts(new { experienceLevel = "Mid" }).Experience);
        Assert.Equal(0, Facts(new { experienceLevel = "Lead" }).Experience);
    }

    [Fact]
    public void Eckdaten_stehen_im_Abgleich_und_senken_bei_Abweichung_den_Score()
    {
        static QuestionnaireResponse Response(Dictionary<string, object?> answers) =>
            new() { AnswersJson = JsonSerializer.Serialize(answers), JobType = QuestionnaireCatalog.JuniorDeveloper };
        var service = new MatchingService();
        var applicant = Response(Answers.ApplicantRequired());
        var company = Response(Answers.CompanyRequired());
        var fits = service.Calculate(applicant, company, Facts(new { salaryExpectation = "45000" }));
        var tooHigh = service.Compare(applicant, company, Facts(new { salaryExpectation = "90000" }));

        Assert.True(tooHigh.Score < fits.Score);
        Assert.Equal(44, fits.Total);
        Assert.Equal(["Gehalt", "Ort", "Skills", "Erfahrung"], tooHigh.Items.Where(i => i.Category == "Eckdaten").Select(i => i.Topic));
        Assert.Equal("90.000 €", tooHigh.Items[0].ApplicantAnswer);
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

        Assert.Equal(_service.Calculate(applicant, company).Score, _service.Compare(applicant, company).Score);
    }

    [Fact]
    public void Spiegelfragen_sind_positionsgleich_in_derselben_Kategorie()
    {
        var pairs = QuestionnaireCatalog.GetMirrorPairs(QuestionnaireCatalog.JuniorDeveloper);

        Assert.Equal(45, pairs.Count);
        Assert.All(pairs, p => Assert.Equal(p.Applicant.Category, p.Company.Category));
        Assert.All(pairs, p => Assert.Equal(p.Applicant.Type == "text", p.Company.Type == "text"));
    }
}
