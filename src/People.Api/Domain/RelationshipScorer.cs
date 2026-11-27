namespace People.Api.Domain;

/// <summary>
/// Scores for one relationship, derived from its interaction log.
/// GoodForMe: 0-100, how good the relationship is for me (how they treat me + how I feel afterwards).
/// Karma: -100..100, mutual kindness, reduced when one side gives much more than the other.
/// Balance: my treatment minus theirs. Positive = I give more than I get.
/// </summary>
public record ProfileScore(
    int Count, double Their, double Mine, double Energy,
    int? GoodForMe, int? Karma, double Balance,
    string Trend, string Verdict, string Confidence,
    DateTime? LastAt, int? DaysSinceLast);

public static class RelationshipScorer
{
    /// <summary>Recent interactions count more: an entry loses half its weight every 180 days.</summary>
    public const double HalfLifeDays = 180;
    /// <summary>Fewer interactions than this and the verdict stays "unknown".</summary>
    public const int MinForVerdict = 3;

    public static int DefaultCadence(Circle circle) => circle switch
    {
        Circle.Inner => 14,
        Circle.New => 21,
        _ => 45,
    };

    public static ProfileScore Compute(IReadOnlyCollection<Interaction> items, DateTime nowUtc)
    {
        if (items.Count == 0)
            return new ProfileScore(0, 0, 0, 0, null, null, 0, "unknown", "unknown", "none", null, null);

        double AgeDays(Interaction i) => Math.Max(0, (nowUtc - i.OccurredAt).TotalDays);
        double Weight(Interaction i) => Math.Pow(0.5, AgeDays(i) / HalfLifeDays);

        var total = items.Sum(Weight);
        double Avg(Func<Interaction, int> pick) => items.Sum(i => pick(i) * Weight(i)) / total;

        var their = Avg(i => i.TheirTreatment);
        var mine = Avg(i => i.MyTreatment);
        var energy = Avg(i => i.Energy);

        var good = (int)Math.Round(50 + 25 * (0.5 * their + 0.5 * energy));
        var mutual = (their + mine) / 2;
        var imbalance = Math.Abs(their - mine);
        var karma = (int)Math.Round(Math.Clamp(50 * mutual - 6.25 * imbalance, -100, 100));

        var last = items.Max(i => i.OccurredAt);
        var days = Math.Max(0, (int)(nowUtc - last).TotalDays);

        var verdict = items.Count < MinForVerdict ? "unknown" : Verdict(good, karma);
        var confidence = items.Count < MinForVerdict ? "low" : items.Count < 8 ? "medium" : "high";

        return new ProfileScore(
            items.Count, Round(their), Round(mine), Round(energy),
            good, karma, Round(mine - their),
            Trend(items, nowUtc), verdict, confidence, last, days);
    }

    public static string Verdict(int goodForMe, int karma)
    {
        if (goodForMe >= 65 && karma >= 25) return "nurture";
        if (goodForMe < 35 || karma <= -25) return "protect";
        if (goodForMe < 45 || karma < 0) return "watch";
        return "keep";
    }

    /// <summary>Last 90 days vs the 180 days before that, on how they treat me and how I feel after.</summary>
    public static string Trend(IReadOnlyCollection<Interaction> items, DateTime nowUtc)
    {
        double Score(Interaction i) => (i.TheirTreatment + i.Energy) / 2.0;
        var recent = items.Where(i => (nowUtc - i.OccurredAt).TotalDays <= 90).Select(Score).ToList();
        var prior = items.Where(i =>
        {
            var a = (nowUtc - i.OccurredAt).TotalDays;
            return a > 90 && a <= 270;
        }).Select(Score).ToList();
        if (recent.Count < 2 || prior.Count < 2) return "unknown";
        var diff = recent.Average() - prior.Average();
        return diff >= 0.5 ? "improving" : diff <= -0.5 ? "declining" : "steady";
    }

    static double Round(double v) => Math.Round(v, 2);
}
