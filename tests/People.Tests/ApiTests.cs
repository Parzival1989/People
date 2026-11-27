using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace People.Tests;

public class ApiFixture : IDisposable
{
    public readonly WebApplicationFactory<Program> Factory;
    readonly string _db = Path.Combine(Path.GetTempPath(), $"people-test-{Guid.NewGuid():N}.db");

    public ApiFixture()
    {
        Environment.SetEnvironmentVariable("OWNER_PASSWORD", "test-password");
        Environment.SetEnvironmentVariable("AUTH_SECRET", "test-secret-test-secret-test-secret");
        Environment.SetEnvironmentVariable("SQLITE_PATH", _db);
        Environment.SetEnvironmentVariable("DATABASE_URL", null);
        Factory = new WebApplicationFactory<Program>();
    }

    public HttpClient NewClient() =>
        Factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true });

    public async Task<HttpClient> SignedInClient()
    {
        var c = NewClient();
        var r = await c.PostAsJsonAsync("/api/auth/login", new { password = "test-password" });
        r.EnsureSuccessStatusCode();
        return c;
    }

    public void Dispose()
    {
        Factory.Dispose();
        try { File.Delete(_db); } catch { /* temp file */ }
    }
}

public class ApiTests(ApiFixture fx) : IClassFixture<ApiFixture>
{
    [Fact]
    public async Task Api_requires_sign_in()
    {
        var c = fx.NewClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.GetAsync("/api/people")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await c.GetAsync("/api/health")).StatusCode);
    }

    [Fact]
    public async Task Wrong_password_is_rejected()
    {
        var r = await fx.NewClient().PostAsJsonAsync("/api/auth/login", new { password = "nope" });
        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
    }

    [Fact]
    public async Task Sign_in_sets_http_only_cookie_and_unlocks_api()
    {
        var c = fx.NewClient();
        var login = await c.PostAsJsonAsync("/api/auth/login", new { password = "test-password" });
        Assert.Contains(login.Headers.GetValues("Set-Cookie"), v => v.Contains("httponly", StringComparison.OrdinalIgnoreCase));
        Assert.Equal(HttpStatusCode.OK, (await c.GetAsync("/api/people")).StatusCode);

        await c.PostAsync("/api/auth/logout", null);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.GetAsync("/api/people")).StatusCode);
    }

    [Fact]
    public async Task Person_with_entries_gets_a_verdict_and_shows_in_insights()
    {
        var c = await fx.SignedInClient();
        var created = await c.PostAsJsonAsync("/api/people", new { name = "Alex", circle = "Inner", relation = "Friend" });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var id = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        for (var n = 1; n <= 3; n++)
        {
            var r = await c.PostAsJsonAsync($"/api/people/{id}/interactions", new
            {
                occurredAt = DateTime.UtcNow.AddDays(-n * 30), kind = "Meetup",
                theirTreatment = 2, myTreatment = 2, energy = 2, note = "Good night out",
            });
            Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        }

        var detail = await c.GetFromJsonAsync<JsonElement>($"/api/people/{id}");
        Assert.Equal("nurture", detail.GetProperty("person").GetProperty("score").GetProperty("verdict").GetString());
        Assert.Equal(3, detail.GetProperty("interactions").GetArrayLength());

        var insights = await c.GetFromJsonAsync<JsonElement>("/api/insights");
        Assert.Contains(insights.GetProperty("nurture").EnumerateArray(), x => x.GetProperty("id").GetGuid() == id);
        Assert.True(insights.GetProperty("timeSplit").GetProperty("nurture").GetInt32() >= 1);
    }

    [Fact]
    public async Task Validation_rejects_bad_input()
    {
        var c = await fx.SignedInClient();
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/people", new { name = "  " })).StatusCode);

        var p = await c.PostAsJsonAsync("/api/people", new { name = "Sam" });
        var id = (await p.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var bad = await c.PostAsJsonAsync($"/api/people/{id}/interactions", new
        {
            occurredAt = DateTime.UtcNow, theirTreatment = 5, myTreatment = 0, energy = 0,
        });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await c.GetAsync($"/api/people/{Guid.NewGuid()}")).StatusCode);
    }

    [Fact]
    public async Task Export_then_replace_import_restores_the_data()
    {
        var c = await fx.SignedInClient();
        var p = await c.PostAsJsonAsync("/api/people", new { name = "Round Trip", circle = "New" });
        var id = (await p.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        await c.PostAsJsonAsync($"/api/people/{id}/interactions", new
        {
            occurredAt = DateTime.UtcNow.AddDays(-2), theirTreatment = 1, myTreatment = 1, energy = 0,
        });

        var backup = await c.GetStringAsync("/api/export");
        await c.DeleteAsync($"/api/people/{id}");
        Assert.Equal(HttpStatusCode.NotFound, (await c.GetAsync($"/api/people/{id}")).StatusCode);

        var import = await c.PostAsync("/api/import?mode=replace",
            new StringContent(backup, System.Text.Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.OK, import.StatusCode);

        var detail = await c.GetFromJsonAsync<JsonElement>($"/api/people/{id}");
        Assert.Equal("Round Trip", detail.GetProperty("person").GetProperty("name").GetString());
        Assert.Equal(1, detail.GetProperty("interactions").GetArrayLength());
    }

    [Fact]
    public async Task Unknown_api_routes_return_json_404_not_html()
    {
        var c = await fx.SignedInClient();
        var r = await c.GetAsync("/api/does-not-exist");
        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
        Assert.Equal("application/json", r.Content.Headers.ContentType?.MediaType);
    }
}
