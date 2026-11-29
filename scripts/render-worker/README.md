# Cloud render worker

Renders beat videos for U2C Beatstore with U2C Studio's native renderer, so the producer's own computer does not have to. The store queues jobs (`/visualizer/<track>` → *Render in the cloud*); this worker claims them, renders, and sends the MP4 back as an ordinary video (source `server-render`).

It cannot run on Vercel (Chromium + ffmpeg for minutes). Run it on any machine with the renderer: a VPS, a home server, Cloud Run, or a GitHub Actions job. A 30 s render takes about 3 minutes on 4 CPU cores.

## Set up
1. Apply migrations 206, 207 and 208 on Supabase.
2. **Settings → Access tokens → Create**, tick *Render worker*. Copy the token (shown once).
3. Run the worker:
   ```bash
   docker build -f scripts/render-worker/Dockerfile -t u2c-render-worker .
   docker run --init --restart unless-stopped \
     -e U2C_STORE_URL=https://uche-beatstore-g-a.vercel.app -e U2C_TOKEN=u2c_… \
     u2c-render-worker
   ```
   Without Docker: check out `BEATMAKING-VISUALS`, install its `motion/` requirements (Node 22, ffmpeg, the Python venv), then
   `U2C_STORE_URL=… U2C_TOKEN=… U2C_RENDERER_DIR=/path/to/motion node --experimental-strip-types scripts/render-worker/worker.ts`.

## What it does
`POST /api/render/claim` → download the beat (`GET /api/render/jobs/<id>/audio`, the WAV if there is one) → ffmpeg to 44.1 kHz WAV → `node render.mjs --beat … --look … --stage … --aspect … --len … --title … --out … [--cues …]` → presign / PUT / register (`docs/visualizer-api.md`) → `POST …/complete`. It heartbeats every 30 s; a canceled job tells it to stop on the next heartbeat, and a job whose worker dies is handed out again after 5 minutes (3 tries, then it fails). A failure is reported with a fixed, safe sentence, never a path or command; the detail stays in the worker's own log.

## Known Studio-side requirements (found by a real render)
- The renderer needs `node tools/sync_web.mjs --web <web-app>` run once in `motion/` (it generates `film/v9/src` from the web app). The Dockerfile does it.
- `sync_web.mjs` does not copy `web-app/src/analysis/bandenv.js`, which `meterstreams.js` imports, so a fresh checkout fails with `ERR_MODULE_NOT_FOUND`. The Dockerfile copies it by hand; the real fix is one line in `sync_web.mjs`'s file list (BEATMAKING-VISUALS).
- Without Docker, do both steps yourself before starting the worker.
- Run it with `--init`: the worker is PID 1, and each render leaves the renderer's Chromium processes for PID 1 to reap; without an init they stay as zombies (seven per render in the 2026-11-29 test).
- The image runs as `node`, and the renderer writes inside its own checkout (`film/data`, `film/renders`, the cover slot), so the Dockerfile hands `/studio/motion` to `node`. Without that every render fails with `EACCES` (found by the first container run, 2026-11-29).
- The player look needs the Studio fix of 2026-11-29 (`render.mjs` runs `clicks.py` / `sfx.py` with the venv's Python, and skips the voice when there is no Piper model). Older Studio checkouts fail every player render with `No module named 'numpy'`.
- A render longer than the beat (60 s of a 60 s beat) needs the same day's `clipdata.py` fix; before it, it failed.

## Tested end to end (2026-11-29)
Against a local database with every migration applied (206–208 included) and `next dev` without R2: the image built from the Studio PR branch claimed jobs queued from `/visualizer/<track>`, rendered exe 15 s / 30 s (about 2.5 and 4.5 min on 4 cores), player 16:9 15 s and lab 60 s with the beat's own cover, uploaded them and completed the jobs; a failure reached the page as the fixed sentence, and cancelling a running job from the page stopped the render within one heartbeat. `tools/u2c.py push` sent a 43 MB render through the same routes, and *On store* put it on `/store/<track>`. Not covered: the R2 presigned path (production) and a real Supabase project.

## Limits and notes
- Lengths are the renderer's 15 / 30 / 60 s. Looks: exe, lab, scope, player.
- One job at a time per worker; run several workers for more. A token only ever reaches its own producer's jobs.
- **Covers:** the beat's own cover goes into the renderer's slot 0 for that render (centre-cropped to 1024² by ffmpeg) and the renderer's own cover is put back afterwards. The store only hands out an https URL or a store path; the worker sends its token only to the store itself, caps the download at 15 MB, and a cover that cannot be fetched is skipped, never a failed job. Covers 1–4 (the "browse" covers) are not set; a re-render can reuse the cue sheet of an existing video through `from_visualizer_id`.
- Licensed fonts are not in the public renderer repo: mount them into the renderer's `assets/fonts` for the real typography.
