using Microsoft.EntityFrameworkCore;
using People.Api.Auth;
using People.Api.Data;
using People.Api.Domain;

namespace People.Api.Endpoints;

public record LoginRequest(string? Password);

public static class ApiEndpoints
{
    const int InsightWindowDays = 90;

    public static void MapAuthApi(this WebApplication app, OwnerAuth auth)
    {
        var g = app.MapGroup("/api");

        g.MapGet("/health", () => Results.Ok(new { status = "ok" }));

        g.MapPost("/auth/login", (LoginRequest req, HttpContext ctx) =>
        {
            if (!auth.PasswordConfigured)
                return Results.Json(new { error = "The owner password isn't set. Add OWNER_PASSWORD to the server's variables." }, statusCode: 503);
            if (!auth.Matches(req.Password))
                return Results.Json(new { error = "Wrong password." }, statusCode: 401);

            ctx.Response.Cookies.Append(OwnerAuth.CookieName, auth.IssueToken(), new CookieOptions
            {
                HttpOnly = true,
                Secure = ctx.Request.IsHttps,
                SameSite = SameSiteMode.Strict,
                Expires = DateTimeOffset.UtcNow.Add(OwnerAuth.SessionLength),
                Path = "/",
            });
            return Results.Ok(new { ok = true });
        }).RequireRateLimiting("login");

        g.MapPost("/auth/logout", (HttpContext ctx) =>
        {
            ctx.Response.Cookies.Delete(OwnerAuth.CookieName, new CookieOptions { Path = "/" });
            return Results.Ok(new { ok = true });
        });

        g.MapGet("/auth/me", () => Results.Ok(new { authenticated = true })).RequireAuthorization();
    }

    public static void MapPeopleApi(this WebApplication app)
    {
        var g = app.MapGroup("/api").RequireAuthorization();

        // ---- people ----
        g.MapGet("/people", async (AppDb db) =>
        {
            var now = DateTime.UtcNow;
            var people = await db.People.AsNoTracking().Include(p => p.Interactions).OrderBy(p => p.Name).ToListAsync();
            return people.Select(p => ToView(p, now)).ToList();
        });

        g.MapPost("/people", async (PersonInput input, AppDb db) =>
        {
            var errors = Validation.Person(input.Name, input.Nickname, input.Relation, input.HowWeMet, input.Notes, input.CadenceDays);
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            var p = new Person
            {
                Name = Validation.Clean(input.Name)!,
                Nickname = Validation.Clean(input.Nickname),
                Relation = Validation.Clean(input.Relation),
                Circle = input.Circle ?? Circle.Peripheral,
                HowWeMet = Validation.Clean(input.HowWeMet),
                Notes = Validation.Clean(input.Notes),
                CadenceDays = input.CadenceDays,
                Archived = input.Archived ?? false,
            };
            db.People.Add(p);
            await db.SaveChangesAsync();
            return Results.Created($"/api/people/{p.Id}", ToView(p, DateTime.UtcNow));
        });

        g.MapGet("/people/{id:guid}", async (Guid id, AppDb db) =>
        {
            var p = await db.People.AsNoTracking().Include(x => x.Interactions).FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound(new { error = "That person doesn't exist." });
            var items = p.Interactions.OrderByDescending(i => i.OccurredAt).Select(ToView).ToList();
            return Results.Ok(new PersonDetail(ToView(p, DateTime.UtcNow), items));
        });

        g.MapPut("/people/{id:guid}", async (Guid id, PersonInput input, AppDb db) =>
        {
            var errors = Validation.Person(input.Name, input.Nickname, input.Relation, input.HowWeMet, input.Notes, input.CadenceDays);
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            var p = await db.People.Include(x => x.Interactions).FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound(new { error = "That person doesn't exist." });

            p.Name = Validation.Clean(input.Name)!;
            p.Nickname = Validation.Clean(input.Nickname);
            p.Relation = Validation.Clean(input.Relation);
            p.HowWeMet = Validation.Clean(input.HowWeMet);
            p.Notes = Validation.Clean(input.Notes);
            p.CadenceDays = input.CadenceDays;
            if (input.Circle is not null) p.Circle = input.Circle.Value;
            if (input.Archived is not null) p.Archived = input.Archived.Value;
            await db.SaveChangesAsync();
            return Results.Ok(ToView(p, DateTime.UtcNow));
        });

        g.MapDelete("/people/{id:guid}", async (Guid id, AppDb db) =>
        {
            var p = await db.People.FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound(new { error = "That person doesn't exist." });
            db.People.Remove(p);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        // ---- interactions ----
        g.MapPost("/people/{id:guid}/interactions", async (Guid id, InteractionInput input, AppDb db) =>
        {
            var errors = Validation.Interaction(input.OccurredAt, input.TheirTreatment, input.MyTreatment, input.Energy, input.Note);
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            if (!await db.People.AnyAsync(p => p.Id == id))
                return Results.NotFound(new { error = "That person doesn't exist." });

            var i = new Interaction
            {
                PersonId = id,
                OccurredAt = input.OccurredAt!.Value.ToUniversalTime(),
                Kind = input.Kind ?? InteractionKind.Other,
                TheirTreatment = input.TheirTreatment!.Value,
                MyTreatment = input.MyTreatment!.Value,
                Energy = input.Energy!.Value,
                Note = Validation.Clean(input.Note),
            };
            db.Interactions.Add(i);
            await db.SaveChangesAsync();
            return Results.Created($"/api/interactions/{i.Id}", ToView(i));
        });

        g.MapPut("/interactions/{id:guid}", async (Guid id, InteractionInput input, AppDb db) =>
        {
            var errors = Validation.Interaction(input.OccurredAt, input.TheirTreatment, input.MyTreatment, input.Energy, input.Note);
            if (errors.Count > 0) return Results.ValidationProblem(errors);
            var i = await db.Interactions.FirstOrDefaultAsync(x => x.Id == id);
            if (i is null) return Results.NotFound(new { error = "That entry doesn't exist." });

            i.OccurredAt = input.OccurredAt!.Value.ToUniversalTime();
            i.Kind = input.Kind ?? i.Kind;
            i.TheirTreatment = input.TheirTreatment!.Value;
            i.MyTreatment = input.MyTreatment!.Value;
            i.Energy = input.Energy!.Value;
            i.Note = Validation.Clean(input.Note);
            await db.SaveChangesAsync();
            return Results.Ok(ToView(i));
        });

        g.MapDelete("/interactions/{id:guid}", async (Guid id, AppDb db) =>
        {
            var i = await db.Interactions.FirstOrDefaultAsync(x => x.Id == id);
            if (i is null) return Results.NotFound(new { error = "That entry doesn't exist." });
            db.Interactions.Remove(i);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        // ---- insights: where to put your time ----
        g.MapGet("/insights", async (AppDb db) =>
        {
            var now = DateTime.UtcNow;
            var people = await db.People.AsNoTracking().Include(p => p.Interactions)
                .Where(p => !p.Archived).ToListAsync();
            var rows = people.Select(p => ToView(p, now)).ToList();

            InsightItem Item(PersonView v)
            {
                int? overdue = v.Score.DaysSinceLast is { } d ? d - v.CadenceEffective : null;
                return new InsightItem(v.Id, v.Name, v.Circle, v.Score.Verdict, v.Score.GoodForMe, v.Score.Karma,
                    v.Score.DaysSinceLast, v.CadenceEffective, overdue, v.Score.Trend);
            }

            var nurture = rows.Where(v => v.Score.Verdict == "nurture").Select(Item)
                .OrderByDescending(i => i.OverdueDays ?? int.MinValue).ThenByDescending(i => i.GoodForMe).ToList();
            var reconnect = rows.Where(v => v.Score.Verdict == "keep").Select(Item)
                .Where(i => i.OverdueDays > 0).OrderByDescending(i => i.OverdueDays).ToList();
            var protect = rows.Where(v => v.Score.Verdict == "protect"
                    || (v.Score.Verdict == "watch" && v.Score.Trend == "declining")).Select(Item)
                .OrderBy(i => i.GoodForMe).ToList();

            // Where the last 90 days of logged contact actually went, by each person's current verdict.
            var since = now.AddDays(-InsightWindowDays);
            var split = new Dictionary<string, int>
                { ["nurture"] = 0, ["keep"] = 0, ["watch"] = 0, ["protect"] = 0, ["unknown"] = 0 };
            foreach (var p in people)
            {
                var v = rows.First(r => r.Id == p.Id).Score.Verdict;
                split[v] += p.Interactions.Count(i => i.OccurredAt >= since);
            }
            return new Insights(nurture, reconnect, protect, split, split.Values.Sum(), InsightWindowDays);
        });

        // ---- backup ----
        g.MapGet("/export", async (AppDb db, HttpContext ctx) =>
        {
            var people = await db.People.AsNoTracking().Include(p => p.Interactions).OrderBy(p => p.Name).ToListAsync();
            var file = new ExportFile(1, DateTime.UtcNow, people.Select(p => new ExportPerson(
                p.Id, p.Name, p.Nickname, p.Relation, p.Circle, p.HowWeMet, p.Notes, p.CadenceDays, p.Archived, p.CreatedAt,
                p.Interactions.OrderBy(i => i.OccurredAt).Select(ToView).ToList())).ToList());
            ctx.Response.Headers.ContentDisposition = $"attachment; filename=\"people-backup-{DateTime.UtcNow:yyyy-MM-dd}.json\"";
            return Results.Ok(file);
        });

        g.MapPost("/import", async (ExportFile file, string? mode, AppDb db) =>
        {
            if (file.Version != 1 || file.People is null)
                return Results.BadRequest(new { error = "This isn't a People backup file." });
            if (file.People.Count > 5000 || file.People.Sum(p => p.Interactions?.Count ?? 0) > 100_000)
                return Results.BadRequest(new { error = "That backup is too large to import." });

            foreach (var p in file.People)
            {
                var pe = Validation.Person(p.Name, p.Nickname, p.Relation, p.HowWeMet, p.Notes, p.CadenceDays);
                if (pe.Count > 0) return Results.BadRequest(new { error = $"\"{p.Name}\" can't be imported: {pe.First().Value[0]}" });
                foreach (var i in p.Interactions ?? [])
                {
                    var ie = Validation.Interaction(i.OccurredAt, i.TheirTreatment, i.MyTreatment, i.Energy, i.Note);
                    if (ie.Count > 0) return Results.BadRequest(new { error = $"An entry for \"{p.Name}\" can't be imported: {ie.First().Value[0]}" });
                }
            }

            var replace = string.Equals(mode, "replace", StringComparison.OrdinalIgnoreCase);
            await using var tx = await db.Database.BeginTransactionAsync();
            if (replace)
            {
                await db.Interactions.ExecuteDeleteAsync();
                await db.People.ExecuteDeleteAsync();
            }

            var existingPeople = (await db.People.ToListAsync()).ToDictionary(p => p.Id);
            var existingInteractions = (await db.Interactions.ToListAsync()).ToDictionary(i => i.Id);
            int addedPeople = 0, addedEntries = 0;

            foreach (var ep in file.People)
            {
                if (!existingPeople.TryGetValue(ep.Id, out var person))
                {
                    person = new Person { Id = ep.Id == Guid.Empty ? Guid.NewGuid() : ep.Id, CreatedAt = ep.CreatedAt };
                    db.People.Add(person);
                    existingPeople[person.Id] = person;
                    addedPeople++;
                }
                person.Name = Validation.Clean(ep.Name)!;
                person.Nickname = Validation.Clean(ep.Nickname);
                person.Relation = Validation.Clean(ep.Relation);
                person.Circle = ep.Circle;
                person.HowWeMet = Validation.Clean(ep.HowWeMet);
                person.Notes = Validation.Clean(ep.Notes);
                person.CadenceDays = ep.CadenceDays;
                person.Archived = ep.Archived;

                foreach (var ei in ep.Interactions ?? [])
                {
                    if (!existingInteractions.TryGetValue(ei.Id, out var it))
                    {
                        it = new Interaction { Id = ei.Id == Guid.Empty ? Guid.NewGuid() : ei.Id, PersonId = person.Id };
                        db.Interactions.Add(it);
                        existingInteractions[it.Id] = it;
                        addedEntries++;
                    }
                    it.OccurredAt = ei.OccurredAt.ToUniversalTime();
                    it.Kind = ei.Kind;
                    it.TheirTreatment = ei.TheirTreatment;
                    it.MyTreatment = ei.MyTreatment;
                    it.Energy = ei.Energy;
                    it.Note = Validation.Clean(ei.Note);
                }
            }
            await db.SaveChangesAsync();
            await tx.CommitAsync();
            return Results.Ok(new { people = file.People.Count, newPeople = addedPeople, newEntries = addedEntries, mode = replace ? "replace" : "merge" });
        });
    }

    static PersonView ToView(Person p, DateTime now) => new(
        p.Id, p.Name, p.Nickname, p.Relation, p.Circle, p.HowWeMet, p.Notes, p.CadenceDays,
        p.CadenceDays ?? RelationshipScorer.DefaultCadence(p.Circle), p.Archived, p.CreatedAt,
        RelationshipScorer.Compute(p.Interactions, now));

    static InteractionView ToView(Interaction i) => new(
        i.Id, i.PersonId, i.OccurredAt, i.Kind, i.TheirTreatment, i.MyTreatment, i.Energy, i.Note);
}
