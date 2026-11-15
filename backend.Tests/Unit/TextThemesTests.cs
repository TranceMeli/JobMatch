using RefreshTokens.Api.Services;

namespace backend.Tests.Unit;

public class TextThemesTests
{
    [Fact]
    public void Erkennt_Themen_ueber_Wortstaemme()
    {
        var themes = TextThemes.Detect(["Wir geben regelmäßig Feedback in Code Reviews und unterstützen beim Lernen."]);

        Assert.Contains("Feedback", themes);
        Assert.Contains("Mentoring", themes);
        Assert.Contains("Weiterentwicklung", themes);
    }

    [Fact]
    public void Selbst_erschaffen_zaehlt_nicht_als_eigenstaendiges_Problemloesen()
    {
        var themes = TextThemes.Detect(["Ich wollte etwas selbst erschaffen."]);

        Assert.DoesNotContain("eigenständiges Problemlösen", themes);
    }

    [Fact]
    public void Selbst_verstehen_zaehlt_als_eigenstaendiges_Problemloesen()
    {
        var themes = TextThemes.Detect(["Ich versuche, das Problem selbst zu verstehen."]);

        Assert.Contains("eigenständiges Problemlösen", themes);
    }

    [Fact]
    public void Gross_und_Kleinschreibung_ist_egal()
    {
        Assert.Contains("Teamarbeit", TextThemes.Detect(["TEAM und GEMEINSAM"]));
    }

    [Fact]
    public void Leerer_Text_ergibt_keine_Themen()
    {
        Assert.Empty(TextThemes.Detect(["", "   "]));
    }
}
