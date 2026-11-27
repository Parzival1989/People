using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using People.Api.Auth;
using People.Api.Data;
using People.Api.Endpoints;

var builder = WebApplication.CreateBuilder(args);
var isDev = builder.Environment.IsDevelopment();

// Railway (and most hosts) tell the app which port to listen on.
if (builder.Configuration["PORT"] is { Length: > 0 } port)
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

// ---- Owner login ----
var ownerAuth = new OwnerAuth(
    builder.Configuration["OWNER_PASSWORD"] ?? (isDev ? "dev-password" : null),
    builder.Configuration["AUTH_SECRET"] ?? (isDev ? "dev-secret-not-for-production" : null));
builder.Services.AddSingleton(ownerAuth);

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidIssuer = OwnerAuth.Issuer,
        ValidAudience = OwnerAuth.Issuer,
        IssuerSigningKey = ownerAuth.SigningKey,
        ClockSkew = TimeSpan.FromMinutes(1),
    };
    o.Events = new JwtBearerEvents
    {
        OnMessageReceived = c =>
        {
            c.Token = c.Request.Cookies[OwnerAuth.CookieName];
            return Task.CompletedTask;
        },
    };
});
builder.Services.AddAuthorization();

builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("login", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 8, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
});

builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
});

builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// ---- Database: Postgres when DATABASE_URL is set (Railway), otherwise a local SQLite file ----
var databaseUrl = builder.Configuration["DATABASE_URL"];
var usePostgres = !string.IsNullOrWhiteSpace(databaseUrl);
builder.Services.AddDbContext<AppDb>(o =>
{
    if (usePostgres) o.UseNpgsql(ToNpgsql(databaseUrl!));
    else o.UseSqlite($"Data Source={builder.Configuration["SQLITE_PATH"] ?? "people.db"}");
});

var app = builder.Build();

if (!ownerAuth.PasswordConfigured)
    app.Logger.LogWarning("OWNER_PASSWORD is not set: nobody can sign in until it is.");

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDb>();
    if (usePostgres) db.Database.Migrate();
    else db.Database.EnsureCreated();
}

app.UseForwardedHeaders();
app.Use(async (ctx, next) =>
{
    var h = ctx.Response.Headers;
    h["X-Content-Type-Options"] = "nosniff";
    h["X-Frame-Options"] = "DENY";
    h["Referrer-Policy"] = "no-referrer";
    h["Content-Security-Policy"] =
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; " +
        "script-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'";
    await next();
});
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        var name = ctx.File.Name;
        // Hashed build assets can be cached forever; the shell and service worker must always be re-checked.
        ctx.Context.Response.Headers.CacheControl =
            ctx.Context.Request.Path.StartsWithSegments("/assets")
                ? "public, max-age=31536000, immutable"
                : "no-cache";
    },
});

app.MapAuthApi(ownerAuth);
app.MapPeopleApi();
app.Map("/api/{**rest}", () => Results.NotFound(new { error = "Not found." }));
app.MapFallbackToFile("index.html", new StaticFileOptions
{
    OnPrepareResponse = ctx => ctx.Context.Response.Headers.CacheControl = "no-cache",
});

app.Run();

// Railway gives DATABASE_URL as postgresql://user:pass@host:port/db. Npgsql wants a key=value string.
static string ToNpgsql(string url)
{
    if (!url.StartsWith("postgres", StringComparison.OrdinalIgnoreCase)) return url;
    var u = new Uri(url);
    var info = u.UserInfo.Split(':', 2);
    return new NpgsqlConnectionStringBuilder
    {
        Host = u.Host,
        Port = u.Port > 0 ? u.Port : 5432,
        Username = Uri.UnescapeDataString(info[0]),
        Password = info.Length > 1 ? Uri.UnescapeDataString(info[1]) : null,
        Database = u.AbsolutePath.TrimStart('/'),
        SslMode = SslMode.Prefer,
    }.ConnectionString;
}

public partial class Program;
