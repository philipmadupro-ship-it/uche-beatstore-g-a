# Visualizer API (U2C Studio × Beatstore)

How any client sends a rendered beat video to a track. Producer only. Migrations 206 (table) and 207 (tokens) must be applied.

## Who may call
- **Browser**: the dashboard session cookie (the page `/visualizer/<trackId>`).
- **Plugin, Python, native renderer**: `Authorization: Bearer u2c_…`, a token made in **Settings → Access tokens**. A token works on the routes below only, for the producer's own tracks; it cannot list or make tokens, and nothing else in the app accepts it. Revoke it in Settings and it stops at once. Limit: 120 requests a minute per token.

## The three calls
1. `POST /api/tracks/{id}/visualizer/presign` `{ "size_bytes": 123 }` → `{ uploadId, uploadUrl, method: "PUT", headers }`.
2. `PUT uploadUrl` with the MP4 bytes and the returned headers. A presigned bucket URL takes no `Authorization`; a same-origin URL (local development without R2) does.
3. `POST /api/tracks/{id}/visualizer` `{ upload_id, aspect: "9:16"|"16:9", length_s, stage?, look?, source?, cue_sheet? }` → `201 { visualizer }`.

Register checks the object exists, begins with an MP4 `ftyp` box, is ≤ 300 MB and ≤ 600 s; otherwise it is deleted and refused (404 / 415 / 413 / 400). One upload registers once (409). The client never names a storage key.

`PATCH …/visualizer/{vizId}` `{ "is_public": true }` puts the video on the public store page (off by default: the MP4 carries the full audio).

Also: `GET /api/tracks/{id}/visualizer`, `GET …/visualizer/{vizId}/video` (Range), `DELETE …/visualizer/{vizId}`.

## Reference clients
- `scripts/ops/push-visualizer.py` (python3, stdlib only).
- `src/lib/visualizers/client-upload.ts` (`sendVisualizer`, used by the page; `headers` takes a bearer token).

A plugin needs only these three HTTPS calls and a stored token. Store the token in the OS keychain, not in the project file.

## Public store side
`GET /api/store/visualizer/{trackId}` lists the switched-on videos and `GET …/{vizId}/video` streams one (Range, `public, max-age=60`). Both re-check on every request that the video is switched on, belongs to the track's owner, and the track is still listed (an exclusive sale delists it and takes the video down) and still the producer's. Anything else is an empty list or 404; no storage reference is ever returned. `components/store/StoreVisualizer` shows it on `/store/[id]` (muted loop, cover as poster, no autoplay under reduced motion).

## Cloud rendering (mig 208)
Producer: `POST /api/tracks/{id}/visualizer/render` `{ aspect, length_s: 15|30|60, look?, stage?, title?, from_visualizer_id? }` queues a render (max 2 open per beat, 5 per producer); `GET` lists the last 10 jobs; `DELETE …/render/{jobId}` cancels. Worker (token with `visualizer:render`, plus `visualizer:write` for the upload): `POST /api/render/claim` (200 `{ job }`, with `coverUrl` when the beat has an https or store-path cover, or 204), `GET /api/render/jobs/{id}/audio`, `POST …/heartbeat` (409 `{ canceled }` = stop), `POST …/complete` `{ visualizer_id }`, `POST …/fail` `{ error }`. See `scripts/render-worker/README.md`.
