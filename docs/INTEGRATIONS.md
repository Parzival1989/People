# Integration options for People

Researched 27 Nov 2026. Goal: bring in the people around you and, if possible, signals about how you interact (frequency, tone), without breaking platform rules.

## The short version

Meta (Facebook, Messenger, Instagram) and LinkedIn **do not give an app your personal friend list or your personal conversations**. Their official APIs are built for businesses and Pages. The workable routes are (1) contact sources that do have real APIs (Google, Microsoft, the phone's contact picker), and (2) **data exports you upload yourself** (Facebook/Messenger JSON, WhatsApp `.txt`, Telegram `result.json`, LinkedIn `Connections.csv`).

## Social platforms

| Source | Official API can do | Official API cannot do | Verdict |
|---|---|---|---|
| **Facebook (Graph API)** | Login, basic profile. `user_friends` returns only friends who **also use your app** and granted that permission. | Your real friend list. Advanced Access also requires Business Verification. | Not useful for importing friends. |
| **Messenger Platform** | Send/receive messages for a **Facebook Page** (Page token + `pages_messaging`). | No API for a personal profile's inbox. | Not usable for personal chats. |
| **Instagram API** | Data for **professional (Business/Creator) accounts** only. DMs via the Messenger API for professional accounts. | Personal Instagram accounts. | Not usable for personal accounts. |
| **WhatsApp** | Business Platform is aimed at businesses messaging customers. | Reading your personal chats. | Use chat **export** instead (below). |
| **LinkedIn** | Connections API exists but needs partner approval; reported approval rates are very low. Self-serve products are sign-in and share only. | Reading your connections as a normal developer. | Use the LinkedIn data export (`Connections.csv`). |
| **Telegram** | Personal-account API (api_id/api_hash, TDLib/Telethon-style clients) and an official takeout API. | Nothing blocked technically, but it means running a user-session client on a server. | Possible later; the Desktop **export** (`result.json`) is simpler and safer. |
| **Unified third-party APIs** (e.g. Unipile) | Connect a personal Messenger/WhatsApp/LinkedIn account through the vendor. | Not endorsed by the platforms; paid; terms-of-service and account-ban risk; your credentials/data pass through a vendor. | Avoid for v1. |

## Contacts and context sources that work

| Source | What you get | Notes |
|---|---|---|
| **Contact Picker (browser, Android Chrome)** | Names/phones/emails you pick | No server, no OAuth. Great for "add person" on mobile. |
| **vCard / CSV import** | Whole address book from iPhone, Android, Outlook, Google | Works everywhere, one-time. |
| **Google People API** | `people.connections.list` (your contacts) and `otherContacts.list` (people auto-added from interactions) | OAuth, read-only scope. Needs Google app verification if used by others; fine for a single owner in test mode. |
| **Microsoft Graph** | `GET /me/contacts` with `Contacts.Read`, personal Microsoft accounts supported | OAuth via Entra app registration. |
| **Google Calendar / Gmail (metadata)** | Meeting and email frequency per person | Strong "how often do we actually connect" signal. Sensitive scopes; add later. |
| **Android contacts / call log / SMS** | Richest signal | Native app only (not a PWA), and Google Play restricts call-log/SMS access. |

## Data exports you upload (best source for "how they treated me")

| Export | Format | How |
|---|---|---|
| **Facebook + Messenger** | JSON | Accounts Center → Your information and permissions → Export your information; choose JSON; include Friends and Messages. |
| **WhatsApp (per chat)** | `.txt` in a ZIP | Open chat → Export chat → Without media. Two date formats (iOS vs Android). |
| **Telegram** | `result.json` | Telegram Desktop → Settings → Advanced → Export Telegram data. |
| **LinkedIn** | CSV | Settings → Data privacy → Get a copy of your data. |

Parsing happens in the app; only derived stats (message counts, last contact, reply balance) need to be stored, not the raw messages.

## Optional: AI analysis

Anthropic API (or similar) could summarize an imported conversation and propose scores ("they cancelled 5 of the last 6 plans"). Treat as opt-in, per conversation, with you confirming every score. It would send message text to a third party, so it stays off by default.

## Recommended order

1. **v1 (built now):** manual people and interaction log, contact-picker and vCard/CSV import (no external accounts).
2. **v1.1:** Google People API sync (contacts + "other contacts").
3. **v1.2:** export importers: WhatsApp `.txt`, Facebook JSON, Telegram JSON → interaction counts and last-contact dates.
4. **v2:** optional AI-suggested scores from imported chats; Calendar/Gmail frequency signals.
5. **Skip:** official Facebook/Messenger/Instagram/LinkedIn APIs and unofficial scrapers.

## Privacy notes

- Other people's names, messages and your opinions of them are sensitive. The app is single-owner, password-protected, and the database is yours (Railway Postgres).
- Imports should read only what is needed and avoid storing raw message bodies.
