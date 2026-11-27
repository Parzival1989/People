using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace People.Api.Auth;

/// <summary>
/// Single-owner authentication. The password comes from OWNER_PASSWORD, the token signing secret from AUTH_SECRET.
/// If AUTH_SECRET is missing a random one is generated, so sessions end whenever the app restarts.
/// </summary>
public sealed class OwnerAuth
{
    public const string CookieName = "people_session";
    public const string Issuer = "people";
    public static readonly TimeSpan SessionLength = TimeSpan.FromDays(30);

    readonly byte[]? _passwordHash;
    public SymmetricSecurityKey SigningKey { get; }
    public bool PasswordConfigured => _passwordHash is not null;

    public OwnerAuth(string? password, string? secret)
    {
        _passwordHash = string.IsNullOrEmpty(password) ? null : Hash(password);
        var keyBytes = string.IsNullOrEmpty(secret) ? RandomNumberGenerator.GetBytes(32) : Hash(secret);
        SigningKey = new SymmetricSecurityKey(keyBytes);
    }

    public bool Matches(string? attempt)
    {
        if (_passwordHash is null || attempt is null) return false;
        return CryptographicOperations.FixedTimeEquals(_passwordHash, Hash(attempt));
    }

    public string IssueToken()
    {
        var handler = new JsonWebTokenHandler();
        return handler.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Audience = Issuer,
            Subject = new System.Security.Claims.ClaimsIdentity([new("role", "owner")]),
            Expires = DateTime.UtcNow.Add(SessionLength),
            SigningCredentials = new SigningCredentials(SigningKey, SecurityAlgorithms.HmacSha256),
        });
    }

    static byte[] Hash(string s) => SHA256.HashData(Encoding.UTF8.GetBytes(s));
}
