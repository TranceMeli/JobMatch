namespace RefreshTokens.Api.Services;

/// <summary>
/// Was sich je Jobkategorie vom Grundkatalog (Junior Developer) unterscheidet. Schlüssel, Reihenfolge und Fragetyp bleiben
/// gleich, damit Matching, Spiegelfragen und Abgleich für alle Kategorien ohne Sonderfälle funktionieren.
/// </summary>
public sealed record JobTypeVariant(string Name, string Description)
{
    /// <summary>Neue Formulierung je Schlüssel; null = Text aus dem Grundkatalog.</summary>
    public Dictionary<string, Wording> Wordings { get; init; } = [];

    /// <summary>Neue Auswahlmöglichkeiten je Schlüssel, für beide Seiten gleich.</summary>
    public Dictionary<string, string[]> Options { get; init; } = [];

    /// <summary>Thema im Abgleich und Begründung auf der Karte, je Thema des Grundkatalogs.</summary>
    public Dictionary<string, (string Label, string Reason)> Topics { get; init; } = [];
}

public sealed record Wording(
    string? Applicant = null,
    string? Company = null,
    (string Min, string Max)? ApplicantScale = null,
    (string Min, string Max)? CompanyScale = null);

public static class JobTypeVariants
{
    private static readonly string[] LearningStyles = ["Dokumentation lesen", "Videos und Kurse", "Gemeinsam arbeiten", "Ausprobieren", "Feedback-Runden"];
    private static readonly string[] InterviewFormats = ["Gespräch", "Probetag", "Praktische Aufgabe", "Fachgespräch"];
    private static readonly string[] Priorities = ["Mentoring", "Weiterbildung", "Moderne Werkzeuge", "Interessante Projekte", "Gutes Team", "Remote", "Flexible Arbeitszeiten", "Eigenverantwortung"];

    public static readonly IReadOnlyList<JobTypeVariant> All =
    [
        new("QA Engineer", "Testen, Automatisierung, Qualität")
        {
            Options = new()
            {
                ["technologies"] = ["Selenium", "Playwright", "Cypress", "Postman", "JMeter", "JavaScript / TypeScript", "Java", "Python", "SQL"],
                ["developmentFocus"] = ["Manuelles Testen", "Testautomatisierung", "API-Tests", "Last- und Performancetests", "Mobile Tests", "Barrierefreiheit"],
                ["tools"] = ["Git", "Jira", "TestRail", "Xray", "CI/CD", "Docker"],
                ["methods"] = ["Scrum", "Kanban", "Explorative Tests", "Testentwurf nach ISTQB", "Continuous Integration", "Test-Driven Development"],
                ["careerDirection"] = ["Testautomatisierung", "Testmanagement", "Softwareentwicklung", "DevOps", "Sicherheitstests", "Barrierefreiheit"],
                ["learningStyle"] = LearningStyles,
                ["interviewFormat"] = InterviewFormats,
                ["priorities"] = Priorities,
            },
            Wordings = new()
            {
                ["technologies"] = new("Mit welchen Testwerkzeugen und Sprachen möchtest du gerne arbeiten?", "Welche Testwerkzeuge und Sprachen werden in diesem Team tatsächlich eingesetzt?"),
                ["developmentFocus"] = new("Welche Testbereiche interessieren dich besonders?", "In welchen Testbereichen arbeitet der Junior überwiegend?"),
                ["codeQuality"] = new("Wie wichtig ist dir, von Anfang an in die Entwicklung eingebunden zu sein?", "Wie früh ist die Qualitätssicherung bei euch eingebunden?", CompanyScale: ("erst am Ende", "von Anfang an")),
                ["featureVsMaintenance"] = new(ApplicantScale: ("neue Tests entwerfen", "bestehende Tests pflegen"), CompanyScale: ("neue Tests entwerfen", "bestehende Tests pflegen")),
                ["aiTools"] = new("Möchtest du KI-Tools beim Testen nutzen?", "Sind KI-Tools bei euch erlaubt?"),
                ["teamStyle"] = new(Company: "Wie arbeitet das Team typischerweise?"),
                ["pairProgramming"] = new("Wie gern testest du gemeinsam mit anderen (Pair Testing)?", "Wie oft wird bei euch gemeinsam getestet (Pair Testing)?"),
                ["motivation"] = new("Warum hast du dich für die Qualitätssicherung entschieden?"),
                ["problemSolving"] = new("Wie gehst du vor, wenn du bei einer Aufgabe nicht weiterkommst?"),
                ["juniorReason"] = new(Company: "Warum sucht ihr einen QA Engineer für den Einstieg?"),
                ["support"] = new(Company: "Wie unterstützt ihr einen Junior, wenn er bei einer Aufgabe nicht weiterkommt?"),
            },
            Topics = new()
            {
                ["Technologien"] = ("Testwerkzeuge", "Sehr gute Übereinstimmung bei Testwerkzeugen und Sprachen"),
                ["Entwicklungsbereiche"] = ("Testbereiche", "Die Testschwerpunkte passen sehr gut zusammen"),
                ["Code-Qualität"] = ("Frühe Einbindung", "Qualitätssicherung ist so früh eingebunden wie gewünscht"),
                ["Features und Wartung"] = ("Neue und bestehende Tests", "Die Art der Aufgaben passt zusammen"),
                ["Teamarbeit"] = ("Teamarbeit", "Die bevorzugte Arbeitsweise passt zum Team"),
                ["Pair Programming"] = ("Pair Testing", "Ähnliche Vorstellungen vom gemeinsamen Testen"),
            },
        },
        new("UX/UI Designer", "Research, Prototyping, Designsysteme")
        {
            Options = new()
            {
                ["technologies"] = ["Figma", "Sketch", "Adobe XD", "Axure", "Framer", "Adobe Illustrator", "HTML / CSS"],
                ["developmentFocus"] = ["User Research", "Interaktionsdesign", "Visuelles Design", "Prototyping", "Designsysteme", "Usability-Tests"],
                ["tools"] = ["Miro", "Jira", "Notion", "Storybook", "Maze", "Zeplin"],
                ["methods"] = ["Scrum", "Kanban", "Design Thinking", "Design Sprints", "Nutzerinterviews", "Design Critiques"],
                ["careerDirection"] = ["UX Research", "UI Design", "Product Design", "Designsysteme", "Frontend", "Produktmanagement"],
                ["learningStyle"] = LearningStyles,
                ["interviewFormat"] = InterviewFormats,
                ["priorities"] = Priorities,
            },
            Wordings = new()
            {
                ["technologies"] = new("Mit welchen Design-Programmen möchtest du gerne arbeiten?", "Welche Design-Programme werden in diesem Team tatsächlich eingesetzt?"),
                ["developmentFocus"] = new("Welche Bereiche im Design interessieren dich besonders?", "In welchen Designbereichen arbeitet der Junior überwiegend?"),
                ["codeQuality"] = new("Wie wichtig ist dir Barrierefreiheit im Design?", "Wie wichtig ist Barrierefreiheit in eurem Produkt?"),
                ["featureVsMaintenance"] = new(ApplicantScale: ("neue Konzepte", "Bestehendes verbessern"), CompanyScale: ("neue Konzepte", "Bestehendes verbessern")),
                ["aiTools"] = new("Möchtest du KI-Tools beim Gestalten nutzen?", "Sind KI-Tools bei euch erlaubt?"),
                ["teamStyle"] = new(Company: "Wie arbeitet das Team typischerweise?"),
                ["pairProgramming"] = new("Wie gern gestaltest du gemeinsam mit anderen (Pair Design)?", "Wie oft wird bei euch gemeinsam gestaltet (Pair Design)?"),
                ["motivation"] = new("Warum hast du dich für UX/UI Design entschieden?"),
                ["problemSolving"] = new("Wie gehst du vor, wenn du bei einer Aufgabe nicht weiterkommst?"),
                ["juniorReason"] = new(Company: "Warum sucht ihr einen UX/UI Designer für den Einstieg?"),
                ["support"] = new(Company: "Wie unterstützt ihr einen Junior, wenn er bei einer Aufgabe nicht weiterkommt?"),
            },
            Topics = new()
            {
                ["Technologien"] = ("Design-Programme", "Sehr gute Übereinstimmung bei den Design-Programmen"),
                ["Entwicklungsbereiche"] = ("Designbereiche", "Die Schwerpunkte im Design passen sehr gut zusammen"),
                ["Code-Qualität"] = ("Barrierefreiheit", "Ähnliche Ansprüche an Barrierefreiheit"),
                ["Features und Wartung"] = ("Neues und Bestehendes", "Die Art der Aufgaben passt zusammen"),
                ["Teamarbeit"] = ("Teamarbeit", "Die bevorzugte Arbeitsweise passt zum Team"),
                ["Pair Programming"] = ("Pair Design", "Ähnliche Vorstellungen vom gemeinsamen Gestalten"),
            },
        },
        new("Data Analyst", "Auswertung, SQL, Visualisierung")
        {
            Options = new()
            {
                ["technologies"] = ["SQL", "Python", "R", "Excel", "Power BI", "Tableau", "Looker", "dbt"],
                ["developmentFocus"] = ["Reporting und Dashboards", "Statistische Analyse", "Datenmodellierung", "Datenaufbereitung", "A/B-Tests", "Machine Learning"],
                ["tools"] = ["Git", "Jupyter", "Jira", "Airflow", "Snowflake", "BigQuery"],
                ["methods"] = ["Scrum", "Kanban", "Explorative Datenanalyse", "Peer Reviews", "Dokumentierte Datenmodelle", "CRISP-DM"],
                ["careerDirection"] = ["Data Science", "Data Engineering", "Business Intelligence", "Produktanalyse", "AI", "Teamleitung"],
                ["learningStyle"] = LearningStyles,
                ["interviewFormat"] = InterviewFormats,
                ["priorities"] = Priorities,
            },
            Wordings = new()
            {
                ["technologies"] = new("Mit welchen Datenwerkzeugen und Sprachen möchtest du gerne arbeiten?", "Welche Datenwerkzeuge und Sprachen werden in diesem Team tatsächlich eingesetzt?"),
                ["developmentFocus"] = new("Welche Bereiche der Datenanalyse interessieren dich besonders?", "In welchen Bereichen der Datenanalyse arbeitet der Junior überwiegend?"),
                ["codeQuality"] = new("Wie wichtig sind dir Datenqualität und Dokumentation?", "Wie wichtig sind Datenqualität und Dokumentation im Team?"),
                ["featureVsMaintenance"] = new(ApplicantScale: ("neue Analysen", "bestehende Berichte pflegen"), CompanyScale: ("neue Analysen", "bestehende Berichte pflegen")),
                ["aiTools"] = new("Möchtest du KI-Tools bei der Analyse nutzen?", "Sind KI-Tools bei euch erlaubt?"),
                ["teamStyle"] = new(Company: "Wie arbeitet das Team typischerweise?"),
                ["pairProgramming"] = new("Wie gern arbeitest du zu zweit an einer Analyse?", "Wie oft wird bei euch zu zweit an Analysen gearbeitet?"),
                ["motivation"] = new("Warum hast du dich für die Datenanalyse entschieden?"),
                ["problemSolving"] = new("Wie gehst du vor, wenn du bei einer Aufgabe nicht weiterkommst?"),
                ["juniorReason"] = new(Company: "Warum sucht ihr einen Data Analyst für den Einstieg?"),
                ["support"] = new(Company: "Wie unterstützt ihr einen Junior, wenn er bei einer Aufgabe nicht weiterkommt?"),
            },
            Topics = new()
            {
                ["Technologien"] = ("Datenwerkzeuge", "Sehr gute Übereinstimmung bei Datenwerkzeugen und Sprachen"),
                ["Entwicklungsbereiche"] = ("Analysebereiche", "Die Schwerpunkte in der Datenanalyse passen sehr gut zusammen"),
                ["Code-Qualität"] = ("Datenqualität", "Ähnliche Ansprüche an Datenqualität und Dokumentation"),
                ["Features und Wartung"] = ("Neue und bestehende Berichte", "Die Art der Aufgaben passt zusammen"),
                ["Teamarbeit"] = ("Teamarbeit", "Die bevorzugte Arbeitsweise passt zum Team"),
                ["Pair Programming"] = ("Analysen zu zweit", "Ähnliche Vorstellungen von der Arbeit zu zweit"),
            },
        },
    ];

    public static JobTypeVariant? Find(string jobType) =>
        All.FirstOrDefault(x => string.Equals(x.Name, jobType, StringComparison.OrdinalIgnoreCase));
}
