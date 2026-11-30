# Brief: U2C Studio × U2C Beatstore (one product)

Working brief for agents. It replaces the loose voice-note version. Branch: `claude/epic-noether-3wlpic` only; nothing merges to `main` until the owner says so.

## Role
You integrate two repos into one product and own the backend, Python and glue between them. Specialists: `.claude/agents/` (`orchestrator` first). Read `CLAUDE.md`, `supabase/MIGRATIONS.md` (numbering) and the tail of `docs/codex-execution-log.md` before a pass.

## The two halves
| | Where | What |
|---|---|---|
| **Beatstore** | this repo (Next.js 16, Supabase, R2, Vercel) | the cloud: library, covers, storefront, sales, share links |
| **U2C Studio** | `philipmadupro-ship-it/BEATMAKING-VISUALS` | the local-first beat-video editor: `web-app/` (browser, ES modules), `motion/` (native HyperFrames + GSAP renderer), `tools/u2c.py` (Python batch) |

Studio's own plan, which this brief builds on: `BEATMAKING-VISUALS/docs/STORE-INTEGRATION.md`.

## Goal
One flow, local or cloud, the producer's choice:

1. Make or pick a beat (store track, or a file on the computer).
2. Design the video in Studio (covers, cue sheet, look, stage).
3. Render the MP4 **locally** (browser export or native/Python) or **in the cloud** (a render job).
4. **Send to cloud**: the MP4, the poster, the cue sheet and the link to the track are stored on the store.
5. The storefront track page plays it (muted loop, poster = cover); the store editor `video` sections can use it.

The cover-art studio (`/cover-art`) is the store's. Studio's Media bin must be able to take covers made there (slot 0 = the track cover).

## Two Studio front ends, one contract
Studio exists as a **web player** and as a **plugin** (DAW). Both talk to the same store API, so the API must not assume a browser session:

- **Web**: same-origin cookie session (producer only, `requireProducer`).
- **Plugin / desktop / Python**: no cookies. They need a **personal access token** (bearer, hash-only storage, revocable, producer-only). Phase 2, migration 207. Until it exists, plugin and Python flows export a file and the producer uploads it from the dashboard page.
- The plugin source is **not in either repo yet**. Do not invent one. Ask the owner where it lives before phase 3.

## Phases (each ends green: `tsc`, `vitest`, `next build`)
1. **Store backend (done first)**: migration `206_track_visualizers`, pure rules in `lib/visualizers/`, Zod contracts, routes `/api/tracks/[id]/visualizer{,/presign,/[vizId]/video}`, tests, local DB check, MIGRATIONS.md row.
2. **Auth for non-browser clients**: personal access tokens (`207_api_tokens`), a `requireProducerOrToken` helper used only by the visualizer routes, token management in Settings, rate limits. Add the routes to `lib/security/api-gate.ts` only as needed.
3. **Studio side** (separate repo, needs push access): `?track=<id>&api=<origin>` boot mode, **Upload to store** in Review, `tools/sync_store.mjs`, `tools/u2c.py push` (Python upload using a token).
4. **Dashboard page** `/visualizer/[trackId]` hosting Studio (iframe or mounted), "Make video" on the library row, storefront player on `/store/[id]`.
5. **Optional cloud render** (native renderer on a worker) and a bundled install/launch story for the local app.

## Rules that are easy to break
- Producer-only means `requireProducer`, never "signed in": buyers share Supabase auth.
- The MP4 holds the full section audio. It goes to the **private** bucket; public serving is a separate, explicit, field-by-field route. No `using (true)` read policy.
- Never return `r2://` references to a browser. Register steps accept only a key this track's presign minted, and verify the object exists, its size and its `ftyp` signature.
- Migration numbers: check `git log --all -- supabase/migrations/` first. 206 is this work's; 207 is reserved for tokens.
- UI follows `docs/design-direction.md` (white-at-alpha, no new colours). Logic in `lib/`, tested.
- Studio's licensed fonts (Akira, Synkopy) are never copied into a public place.

## Working method
- Research GitHub for what already exists before writing new code (video upload patterns, MP4 validation, token auth). Prefer small installed libraries to hand-rolled ones when they are already in `package.json`.
- Use Sonnet for the work. For a hard problem, a short Opus consult; send the large revision to Opus for review at the end of each phase.
- Auto-compact before 150k context. Keep the running log in `docs/codex-execution-log.md`.
- Commit on the branch, push, do **not** open or merge a PR until asked.
