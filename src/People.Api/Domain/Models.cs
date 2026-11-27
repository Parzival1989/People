namespace People.Api.Domain;

/// <summary>Where someone sits in your life. Inner = personal life, Peripheral = wider circle, New = recently met.</summary>
public enum Circle { Inner, Peripheral, New }

public enum InteractionKind { Talk, Meetup, Message, Event, Favor, Conflict, Other }

public class Person
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = "";
    public string? Nickname { get; set; }
    public string? Relation { get; set; }
    public Circle Circle { get; set; } = Circle.Peripheral;
    public string? HowWeMet { get; set; }
    public string? Notes { get; set; }
    /// <summary>How often you want to be in touch, in days. Null = default for the circle.</summary>
    public int? CadenceDays { get; set; }
    public bool Archived { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<Interaction> Interactions { get; set; } = new();
}

public class Interaction
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid PersonId { get; set; }
    public Person? Person { get; set; }
    public DateTime OccurredAt { get; set; } = DateTime.UtcNow;
    public InteractionKind Kind { get; set; } = InteractionKind.Other;
    /// <summary>How they treated me: -2 (badly) to +2 (very well).</summary>
    public int TheirTreatment { get; set; }
    /// <summary>How I treated them: -2 to +2.</summary>
    public int MyTreatment { get; set; }
    /// <summary>How I felt afterwards: -2 (drained) to +2 (energised).</summary>
    public int Energy { get; set; }
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

// ---- API shapes ----

public record PersonInput(
    string? Name, string? Nickname, string? Relation, Circle? Circle,
    string? HowWeMet, string? Notes, int? CadenceDays, bool? Archived);

public record InteractionInput(
    DateTime? OccurredAt, InteractionKind? Kind,
    int? TheirTreatment, int? MyTreatment, int? Energy, string? Note);

public record InteractionView(
    Guid Id, Guid PersonId, DateTime OccurredAt, InteractionKind Kind,
    int TheirTreatment, int MyTreatment, int Energy, string? Note);

public record PersonView(
    Guid Id, string Name, string? Nickname, string? Relation, Circle Circle,
    string? HowWeMet, string? Notes, int? CadenceDays, int CadenceEffective,
    bool Archived, DateTime CreatedAt, ProfileScore Score);

public record PersonDetail(PersonView Person, List<InteractionView> Interactions);

public record InsightItem(
    Guid Id, string Name, Circle Circle, string Verdict, int? GoodForMe, int? Karma,
    int? DaysSinceLast, int CadenceDays, int? OverdueDays, string Trend);

public record Insights(
    List<InsightItem> Nurture, List<InsightItem> Reconnect, List<InsightItem> Protect,
    Dictionary<string, int> TimeSplit, int TimeSplitTotal, int WindowDays);

public record ExportPerson(
    Guid Id, string Name, string? Nickname, string? Relation, Circle Circle,
    string? HowWeMet, string? Notes, int? CadenceDays, bool Archived, DateTime CreatedAt,
    List<InteractionView> Interactions);

public record ExportFile(int Version, DateTime ExportedAt, List<ExportPerson> People);
