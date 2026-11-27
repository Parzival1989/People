# People

A private, single-owner app to map the people in your life and how they treat you. Log interactions, rate how they treated you, how you treated them and how you felt afterwards, and see who is good for you and where your time is going.

- **Orbit**: people placed around you by circle (Inner, Peripheral, New). Closer to the centre means better for you.
- **Balance**: how they treat you vs. how you treat them.
- **Time**: where your last 90 days of contact went, who to nurture, reconnect with, or step back from.
- Mobile-first: bottom tabs on a phone (installable as an app), sidebar layout in a desktop browser.

Stack: ASP.NET Core (.NET 10) API + EF Core, React + TypeScript (Vite) served by the API, Postgres on Railway.

## How scores work

Each interaction has three ratings from -2 to +2: how they treated you, how you treated them, how you felt afterwards. Entries lose half their weight every 180 days.

| Score | Meaning |
|---|---|
| Good for me (0-100) | how they treat you + how you feel afterwards; 50 is neutral |
| Karma (-100..100) | mutual kindness, lowered when one side gives much more than the other |
| Verdict | needs 3+ entries: Nurture, Keep steady, Watch, Step back |

The logic lives in `src/People.Api/Domain/RelationshipScorer.cs` and is covered by tests.

## Deploy on Railway (auto-deploys on every push to `main`)

1. In Railway: **New project > Deploy from GitHub repo** and pick this repo. `railway.json` and the `Dockerfile` handle the build.
2. Add a **Postgres** database to the project.
3. On the web service, set variables:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` (reference the Postgres service)
   - `OWNER_PASSWORD` = the password you will sign in with
   - `AUTH_SECRET` = a long random string (keeps you signed in across deploys)
4. Generate a public domain for the service. Open it on your phone and use "Add to Home Screen".

Migrations run automatically on start. If `OWNER_PASSWORD` is missing nobody can sign in.

## Run locally

```bash
# API (SQLite file, dev password "dev-password")
cd src/People.Api && ASPNETCORE_URLS=http://localhost:5080 dotnet run --launch-profile http

# Frontend with hot reload (proxies /api to :5080)
cd web && npm install && npm run dev
```

Tests: `dotnet test` and `cd web && npm run build`.

## Integrations

See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) for which APIs and exports can feed this app (Facebook, Messenger, Instagram, WhatsApp, Google, Microsoft, LinkedIn, Telegram).
