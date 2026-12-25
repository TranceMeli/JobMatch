using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using RefreshTokens.Api.Entities;

namespace RefreshTokens.Api.Services;

/// <summary>Eckdaten aus Bewerberprofil und Stelle, die zusätzlich zum Fragebogen in den Score einfließen.</summary>
public sealed partial record MatchFacts(
    int? SalaryWish,
    string ApplicantLocation,
    string ApplicantExperience,
    IReadOnlyList<string> ApplicantSkills,
    JobPosting Job)
{
    public static readonly string[] ExperienceLevels = ["Junior", "Mid", "Senior", "Lead"];

    private static readonly CultureInfo German = CultureInfo.GetCultureInfo("de-DE");

    public static MatchFacts From(string applicantProfileJson, JobPosting job)
    {
        var data = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(applicantProfileJson) ?? [];
        string Text(string key) => data.TryGetValue(key, out var e) && e.ValueKind == JsonValueKind.String ? e.GetString()!.Trim() : "";

        var skills = data.TryGetValue("skills", out var list) && list.ValueKind == JsonValueKind.Array
            ? list.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.String).Select(x => x.GetString()!.Trim()).Where(x => x.Length > 0).ToList()
            : [];
        var salary = data.TryGetValue("salaryExpectation", out var s) && s.ValueKind == JsonValueKind.Number ? s.GetRawText() : Text("salaryExpectation");

        return new MatchFacts(ParseSalary(salary), Text("location"), Text("experienceLevel"), skills, job);
    }

    /// <summary>Jahresgehalt aus „50000“ oder „50.000“; unplausible Werte zählen als keine Angabe.</summary>
    private static int? ParseSalary(string text)
    {
        if (ThousandsPattern().IsMatch(text)) text = text.Replace(".", "");
        return decimal.TryParse(text, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var value) && value is >= 1000 and <= 1_000_000
            ? (int)value
            : null;
    }

    [GeneratedRegex(@"^\d{1,3}(\.\d{3})+$")]
    private static partial Regex ThousandsPattern();

    // ---- Kriterien: null = nicht vergleichbar ----

    /// <summary>In der Spanne = 1. Darüber höchstens „teilweise“, ab 20 % darüber 0.</summary>
    public double? Salary => (SalaryWish, Job.SalaryMin, Job.SalaryMax) switch
    {
        (null, _, _) or (_, null, null) => null,
        ({ } wish, _, { } max) when wish <= max => 1,
        ({ } wish, _, { } max) => max <= 0 ? 0 : Math.Max(0, 0.7 * (1 - (wish - max) / (max * 0.2))),
        ({ } wish, { } min, null) => wish <= min ? 1 : null, // „ab …“ lässt offen, wie viel möglich ist
    };

    public int? SalaryGap => SalaryWish > Job.SalaryMax ? SalaryWish - Job.SalaryMax : null;

    /// <summary>Verglichen wird nur der Ortsname. Bei Remote spielt er keine Rolle.</summary>
    public double? Location
    {
        get
        {
            var applicant = Words(ApplicantLocation);
            var job = Words(Job.Location);
            if (Job.WorkModel == "Remote" || applicant.Count == 0 || job.Count == 0) return null;
            return applicant.IsSubsetOf(job) || job.IsSubsetOf(applicant) ? 1 : 0;
        }
    }

    /// <summary>Anteil der gesuchten Skills. Schon ein gemeinsamer Skill gilt als teilweise passend.</summary>
    public double? Skills
    {
        get
        {
            if (ApplicantSkills.Count == 0 || Job.Skills.Count == 0) return null;
            var known = ApplicantSkills.ToHashSet(StringComparer.OrdinalIgnoreCase);
            var share = (double)Job.Skills.Count(known.Contains) / Job.Skills.Count;
            return share == 0 ? 0 : 0.4 + 0.6 * share;
        }
    }

    public double? Experience
    {
        get
        {
            var applicant = Array.IndexOf(ExperienceLevels, ApplicantExperience);
            var job = Array.IndexOf(ExperienceLevels, Job.ExperienceLevel);
            if (applicant < 0 || job < 0) return null;
            return Math.Abs(applicant - job) switch { 0 => 1, 1 => 0.5, _ => 0 };
        }
    }

    // ---- Anzeige im Abgleich ----

    public string? SalaryWishText => SalaryWish is { } wish ? Euro(wish) : null;

    public string? SalaryOfferText => (Job.SalaryMin, Job.SalaryMax) switch
    {
        ({ } min, { } max) => $"{min.ToString("N0", German)}–{Euro(max)}",
        ({ } min, null) => $"ab {Euro(min)}",
        (null, { } max) => $"bis {Euro(max)}",
        _ => null,
    };

    public string JobLocationText => Job.WorkModel == "Remote" ? "Remote, der Ort spielt keine Rolle" : Job.Location;

    public static string Euro(int value) => $"{value.ToString("N0", German)} €";

    private static HashSet<string> Words(string text) =>
        WordPattern().Matches(text.ToLowerInvariant()).Select(x => x.Value).ToHashSet();

    [GeneratedRegex(@"\p{L}+")]
    private static partial Regex WordPattern();
}
