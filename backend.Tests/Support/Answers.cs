namespace backend.Tests.Support;

/// <summary>Beispielantworten für den Junior-Developer-Fragebogen beider Seiten.</summary>
public static class Answers
{
    /// <summary>Nur die Pflichtfragen der Bewerberseite.</summary>
    public static Dictionary<string, object?> ApplicantRequired() => new()
    {
        ["technologies"] = new[] { "React", "JavaScript / TypeScript" },
        ["developmentFocus"] = new[] { "Frontend" },
        ["teamStyle"] = "Mischung aus beidem",
        ["autonomy"] = 3,
        ["onboarding"] = 4,
        ["careerDirection"] = new[] { "Frontend", "Full Stack" },
        ["workModel"] = "Hybrid",
        ["priorities"] = new[] { "Mentoring", "Gutes Team" },
        ["motivation"] = "Ich möchte im Team lernen und mich weiterentwickeln.",
        ["problemSolving"] = "Zunächst versuche ich, das Problem selbst zu verstehen, dann frage ich nach Hilfe.",
        ["expectations"] = "Gute Einarbeitung, Feedback und Mentoring.",
    };

    /// <summary>Nur die Pflichtfragen der Unternehmensseite, passend zur Bewerberseite.</summary>
    public static Dictionary<string, object?> CompanyRequired() => new()
    {
        ["technologies"] = new[] { "React", "JavaScript / TypeScript" },
        ["developmentFocus"] = new[] { "Frontend" },
        ["teamStyle"] = "Mischung aus beidem",
        ["autonomy"] = 3,
        ["onboarding"] = 4,
        ["careerSupport"] = new[] { "Frontend", "Full Stack" },
        ["workModel"] = new[] { "Hybrid", "Remote" },
        ["offers"] = new[] { "Mentoring", "Gutes Team" },
        ["juniorReason"] = "Wir wollen Nachwuchs aufbauen, der im Team lernt und sich weiterentwickelt.",
        ["support"] = "Erfahrene Kollegen helfen, nachdem der Junior zunächst selbst versucht hat, das Problem zu verstehen.",
        ["expectations"] = "Eigeninitiative, Feedback annehmen und eine gute Einarbeitung durchlaufen.",
    };

    /// <summary>Optionale Antworten, die gut zueinander passen.</summary>
    public static Dictionary<string, object?> ApplicantOptional() => new()
    {
        ["tools"] = new[] { "Git", "Docker" },
        ["officeDays"] = "2",
        ["hoursPerWeek"] = "35–40 Stunden",
        ["germanLevel"] = "C1",
        ["aiTools"] = "Ja, gern",
        ["buddy"] = 5,
        ["overtime"] = 4,
    };

    public static Dictionary<string, object?> CompanyOptional() => new()
    {
        ["tools"] = new[] { "Git", "Docker" },
        ["officeDays"] = "2",
        ["hoursPerWeek"] = "35–40 Stunden",
        ["germanLevel"] = "B2",
        ["aiTools"] = "Erwünscht",
        ["buddy"] = "Ja",
        ["overtime"] = "Selten",
    };

    public static Dictionary<string, object?> Merge(params Dictionary<string, object?>[] parts)
    {
        var result = new Dictionary<string, object?>();
        foreach (var part in parts)
            foreach (var (key, value) in part)
                result[key] = value;
        return result;
    }
}
