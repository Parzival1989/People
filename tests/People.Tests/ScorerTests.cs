using People.Api.Domain;

namespace People.Tests;

public class ScorerTests
{
    static readonly DateTime Now = new(2026, 11, 27, 12, 0, 0, DateTimeKind.Utc);

    static Interaction Entry(int their, int mine, int energy, int daysAgo = 5) => new()
    {
        TheirTreatment = their, MyTreatment = mine, Energy = energy, OccurredAt = Now.AddDays(-daysAgo),
    };

    static List<Interaction> Repeat(int n, int their, int mine, int energy, int daysAgo = 5) =>
        Enumerable.Range(0, n).Select(_ => Entry(their, mine, energy, daysAgo)).ToList();

    [Fact]
    public void No_entries_means_unknown_and_no_scores()
    {
        var s = RelationshipScorer.Compute([], Now);
        Assert.Equal("unknown", s.Verdict);
        Assert.Null(s.GoodForMe);
        Assert.Null(s.Karma);
        Assert.Null(s.DaysSinceLast);
    }

    [Fact]
    public void Fewer_than_three_entries_keeps_verdict_unknown_but_still_scores()
    {
        var s = RelationshipScorer.Compute(Repeat(2, 2, 2, 2), Now);
        Assert.Equal("unknown", s.Verdict);
        Assert.Equal("low", s.Confidence);
        Assert.Equal(100, s.GoodForMe);
    }

    [Fact]
    public void Mutual_kindness_and_good_energy_is_nurture()
    {
        var s = RelationshipScorer.Compute(Repeat(4, 2, 2, 2), Now);
        Assert.Equal("nurture", s.Verdict);
        Assert.Equal(100, s.GoodForMe);
        Assert.Equal(100, s.Karma);
    }

    [Fact]
    public void Being_treated_badly_and_drained_is_protect()
    {
        var s = RelationshipScorer.Compute(Repeat(4, -2, 1, -2), Now);
        Assert.Equal("protect", s.Verdict);
        Assert.Equal(0, s.GoodForMe);
    }

    [Fact]
    public void Neutral_relationship_is_keep()
    {
        var s = RelationshipScorer.Compute(Repeat(5, 0, 0, 0), Now);
        Assert.Equal("keep", s.Verdict);
        Assert.Equal(50, s.GoodForMe);
        Assert.Equal(0, s.Karma);
    }

    [Fact]
    public void One_sided_giving_lowers_karma_and_shows_positive_balance()
    {
        var even = RelationshipScorer.Compute(Repeat(4, 1, 1, 1), Now);
        var oneSided = RelationshipScorer.Compute(Repeat(4, 0, 2, 1), Now);
        Assert.True(oneSided.Karma < even.Karma);
        Assert.Equal(2, oneSided.Balance);
    }

    [Fact]
    public void Recent_entries_outweigh_old_ones()
    {
        var items = Repeat(4, -2, -2, -2, daysAgo: 700);
        items.AddRange(Repeat(4, 2, 2, 2, daysAgo: 3));
        var s = RelationshipScorer.Compute(items, Now);
        Assert.True(s.GoodForMe > 80, $"expected recent kindness to dominate, got {s.GoodForMe}");
    }

    [Fact]
    public void Trend_detects_improving_and_declining()
    {
        var improving = Repeat(3, -1, 0, -1, daysAgo: 150);
        improving.AddRange(Repeat(3, 2, 2, 2, daysAgo: 10));
        Assert.Equal("improving", RelationshipScorer.Compute(improving, Now).Trend);

        var declining = Repeat(3, 2, 2, 2, daysAgo: 150);
        declining.AddRange(Repeat(3, -1, 0, -1, daysAgo: 10));
        Assert.Equal("declining", RelationshipScorer.Compute(declining, Now).Trend);

        Assert.Equal("unknown", RelationshipScorer.Compute(Repeat(3, 2, 2, 2, 10), Now).Trend);
    }

    [Fact]
    public void Days_since_last_uses_the_newest_entry()
    {
        var items = new List<Interaction> { Entry(1, 1, 1, 40), Entry(1, 1, 1, 12), Entry(1, 1, 1, 90) };
        Assert.Equal(12, RelationshipScorer.Compute(items, Now).DaysSinceLast);
    }

    [Theory]
    [InlineData(Circle.Inner, 14)]
    [InlineData(Circle.New, 21)]
    [InlineData(Circle.Peripheral, 45)]
    public void Default_cadence_depends_on_circle(Circle c, int days) =>
        Assert.Equal(days, RelationshipScorer.DefaultCadence(c));
}
