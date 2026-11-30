# YouTube publisher (Beatstore → social)

A finished beat goes to the producer's own YouTube channel with the same title, description, tags, BPM, key and a buy link the store shows, using one of the beat's rendered videos. It is a native add-on (`youtube-publisher`, Catalog → Add-ons) built on a small publishing layer that TikTok and Instagram Reels can join later.

## What the producer does
1. **Settings → Connected accounts → Connect** (YouTube). Google's consent screen, pick the channel, back to Settings. Disconnect is on the same row.
2. A beat's ⋯ menu → **Publish to YouTube** (also a button on `/visualizer/<id>`). The form at `/library/publish?track=<id>` is filled from the store:
   - **Title** and **Description** from a template (presets: *Store copy*, *Type beat*, and **Save as preset** for your own). `{title} {bpm} {key} {genre} {mood} {producer} {store_url} {price} {description} {tags} {hashtags}`; a part in `[[ ]]` disappears when a value inside is missing.
   - **Tags**: the beat's genre / mood / instrument tags, then search phrases (`<genre> type beat`, `<bpm> bpm`, …), fitted under YouTube's 500 characters.
   - **Video**: the beat's rendered videos, 16:9 first. A vertical video under 3 minutes becomes a Short.
   - **Visibility** Private / Unlisted / Public, or **Schedule** (uploaded private, YouTube publishes it at that time). **Made for kids** defaults to No.
   - Every field has **Copy**, so the text works without connecting anything (local first).
3. **Publish**. The upload runs on the server; the tab can be closed. The beat's history on the form shows progress, then **On YouTube · Open**. A failure says why in one sentence and offers **Retry**; an open upload can be **Canceled**.

A beat that is not on the store gets no buy line (its store page would 404). Org (Label OS) recordings are never published here.

## Setting it up (operator)
1. Google Cloud console → create a project → enable **YouTube Data API v3**.
2. OAuth consent screen: External, add the scopes `youtube.upload` and `youtube.readonly`, add yourself as a test user while the app is in testing.
3. Credentials → OAuth client ID → *Web application*. Authorised redirect URI: `https://<NEXT_PUBLIC_APP_URL>/api/publishing/youtube/callback` (and `http://localhost:3000/api/publishing/youtube/callback` for development).
4. Vercel env: `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`. Optional `SOCIAL_TOKEN_SECRET` (encrypts stored refresh tokens; falls back to the service role key; rotate by moving the old value to `SOCIAL_TOKEN_SECRET_PREVIOUS`).
5. Apply migration **211** (`supabase/migrations/211_social_publishing.sql`, after 206 and 209).
6. Optional: the `frequent-crons` workflow already calls `/api/cron/social-publish` every 15 minutes once `CRON_SECRET` and `APP_URL` are set; Vercel runs it daily as a fallback.

**Google's limits, not ours:**
- Until the Cloud project passes Google's **API audit**, every video uploaded through it is locked **private** (YouTube's rule for unverified projects since 2020). The producer can still make it public by hand in YouTube Studio. Apply for the audit from the API's quota page once it works.
- The default quota is 10,000 units a day and an upload costs about 1,600, so about **6 uploads a day**. The publish route refuses a seventh in 24 hours before it reaches Google; raising the quota is a request to Google.
- A test-mode consent screen expires refresh tokens after 7 days; publish the consent screen to keep a connection.

## How it works
| Piece | Where |
|---|---|
| Platforms (YouTube available; TikTok, Instagram planned) | `src/lib/publishing/platforms.ts` |
| Templates, YouTube limits (title 100 chars, description 5000 bytes, tags 500), tag suggestions | `src/lib/publishing/metadata.ts` (pure, shared by the form and the server) |
| OAuth `state` (HMAC + a nonce cookie, 10 min, bound to the producer) | `src/lib/publishing/oauth-state.ts` |
| Refresh token at rest (AES-256-GCM, aad = user + platform) | `src/lib/publishing/token-box.ts` |
| Google OAuth + resumable upload client | `src/lib/publishing/youtube.ts`, adapter in `adapters.ts` |
| The driver (claim, resume, chunk, finish, fail) | `src/lib/publishing/publish-run.ts` |
| DB glue | `src/lib/publishing/store.server.ts` |
| Routes | `GET /api/publishing/accounts`, `DELETE /api/publishing/accounts/[id]`, `GET /api/publishing/youtube/connect` (+ `?next=` back to a beat's form), `GET /api/publishing/youtube/callback`, `GET|POST /api/tracks/[id]/publish`, `GET|POST|DELETE /api/publishing/publications/[id]` (progress, `{action:"retry"}`, cancel), `GET /api/cron/social-publish` |
| UI | `components/addons/PublishPage.tsx`, `components/settings/ConnectedAccountsCard.tsx` |

**Uploads are resumable and claimed.** A publication is claimed by compare-and-set on `attempts` + `locked_at`; a claim older than 15 minutes is taken over. The video is read from the private bucket in 8 MiB ranges and PUT to YouTube's resumable session; `bytes_sent` and the session URL are saved after each chunk. A function that runs out of its 240 s budget stops cleanly and the cron carries on after asking YouTube how much arrived. 5xx and network errors retry (6 claims at most); quota, refused metadata and a revoked grant fail at once with a fixed sentence, and a revoked grant marks the account `needs_reconnect`.

**Secrets never reach a browser.** The refresh token is sealed before it is stored; the resumable session URL (a bearer credential for that upload) stays in the row; both tables are service-role only (no API-role privilege, RLS on, no policy). Views are built field by field (`lib/publishing/view.ts`).

## Adding TikTok or Instagram Reels
1. Widen the `platform` CHECKs in a new migration.
2. Mark the platform `available` in `platforms.ts`.
3. Write its adapter (`PlatformAdapter`: access token from the refresh token, start, status, put, url) and return it from `publishDeps().adapter`.
4. Its connect / callback routes, mirroring YouTube's (state, nonce cookie, sealed token).
5. Its limits in `metadata.ts` if they differ (TikTok captions, hashtags), and 9:16 only in the form.
TikTok's Content Posting API and Instagram's Graph API both need an app review before posting publicly, like YouTube's audit.
