using People.Api.Domain;

namespace People.Api.Endpoints;

public static class Validation
{
    public static string? Clean(string? s)
    {
        var t = s?.Trim();
        return string.IsNullOrEmpty(t) ? null : t;
    }

    static void Max(Dictionary<string, string[]> e, string field, string? v, int max)
    {
        if (v is not null && v.Length > max) e[field] = [$"Must be {max} characters or fewer."];
    }

    public static Dictionary<string, string[]> Person(string? name, string? nickname, string? relation,
        string? howWeMet, string? notes, int? cadence)
    {
        var e = new Dictionary<string, string[]>();
        if (Clean(name) is null) e["name"] = ["Enter a name."];
        Max(e, "name", Clean(name), 120);
        Max(e, "nickname", Clean(nickname), 80);
        Max(e, "relation", Clean(relation), 60);
        Max(e, "howWeMet", Clean(howWeMet), 500);
        Max(e, "notes", Clean(notes), 4000);
        if (cadence is < 1 or > 730) e["cadenceDays"] = ["Use a number of days between 1 and 730."];
        return e;
    }

    public static Dictionary<string, string[]> Interaction(DateTime? at, int? their, int? mine, int? energy, string? note)
    {
        var e = new Dictionary<string, string[]>();
        if (at is null) e["occurredAt"] = ["Pick a date."];
        else if (at.Value.ToUniversalTime() > DateTime.UtcNow.AddDays(1)) e["occurredAt"] = ["The date can't be in the future."];
        void Score(string f, int? v)
        {
            if (v is null or < -2 or > 2) e[f] = ["Choose a rating from -2 to +2."];
        }
        Score("theirTreatment", their);
        Score("myTreatment", mine);
        Score("energy", energy);
        Max(e, "note", Clean(note), 2000);
        return e;
    }
}
