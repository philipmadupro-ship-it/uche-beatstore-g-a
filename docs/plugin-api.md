# DAW plugin API (FL Studio × Beatstore)

How the U2C plugin (VST3 / CLAP, used in FL Studio) signs in to the store and
sends a beat, and its video, straight from the DAW. Migration **210** (plus
206 and 207) must be applied. The plugin works fully offline; every call here
is optional and only happens when the producer presses a button.

## 1. Sign in (once per computer)
Device sign-in, the same shape as signing in a TV app:

1. Plugin: `POST /api/plugin/link { "client_name": "FL Studio on Studio-PC" }`
   → `{ device_code, user_code: "ABCD-EFGH", verification_uri, verification_uri_complete, expires_in: 600, interval: 3 }`.
2. Plugin shows the code and opens `verification_uri_complete` in the browser.
3. Producer (already signed in to the dashboard) sees `/link`, checks the code and the device name, presses **Approve**.
4. Plugin polls `POST /api/plugin/link/poll { device_code }` every `interval` seconds:
   `202 pending` · `429 slow_down` · `200 { token, scopes, expires_at }` once · `403 denied` · `410 expired | used`.

The token (`u2c_…`, scopes `beats:write` + `visualizer:write`, 180 days) is
minted at the moment it is handed over; only its hash is stored. It shows in
**Settings → Access tokens** under the device's name and can be revoked there.
Store it in the OS keychain, never in the FL project or a preset.

## 2. Send a beat
Same three calls as a video: presign, PUT, register.

1. `POST /api/plugin/beats/presign { file_name, size_bytes }` → `{ uploadId, uploadUrl, method: "PUT", headers }`.
2. `PUT uploadUrl` with the bounce (wav, mp3, flac, aiff, m4a, ogg; ≤ 500 MB) and `headers`.
   A presigned bucket URL takes no `Authorization`; a same-origin URL (local development) does.
3. `POST /api/plugin/beats { upload_id, file_name, title?, analysis?: { bpm, key, scale }, replace_track_id? }`
   → `201 { track: { id, title, store_listed: false }, version, links: { library, visualizer, video_api } }`.

A new beat is a **draft**: never listed until the producer sets prices on the
dashboard. `replace_track_id` makes the bounce the next version of an existing
track (the old audio stays in its version history; the title on the store is
kept). `analysis` is what the DAW knows for sure (project tempo); a bad field is
dropped, not fatal. The preview, waveform and bands are made by the same
background job as a dashboard upload.

`GET /api/plugin/tracks?q=&limit=` lists the producer's own tracks (id, title,
bpm, key, listed), to pick one for a new version or a video.
`GET /api/plugin/me` says who the plugin is signed in as.

## 3. Send its video (optional)
The same token reaches the visualizer routes (`docs/visualizer-api.md`):
presign → PUT → `POST /api/tracks/{id}/visualizer { upload_id, aspect, length_s, look, stage, source: "studio-plugin" }`,
then `PATCH …/visualizer/{vizId} { "is_public": true }` to show it on the
beat's store page. Or queue a cloud render: `POST /api/tracks/{id}/visualizer/render`.

## Rules
- Token only: `/api/plugin/*` never reads a cookie, and a plugin token reaches
  only these routes and the visualizer routes of the producer's own tracks.
- The storage key is minted from the token's owner and an opaque nonce; a
  client never names one, and one producer cannot register another's upload.
- 120 requests a minute per token; sign-in start is limited per IP.

## Reference client
`BEATMAKING-VISUALS/plugin/u2c-store` (Rust, blocking, no async runtime): the
crate the plugin links, plus the `u2c-store` command-line tool that does the
same thing from a terminal (`u2c-store login`, `u2c-store send-beat`, `u2c-store send-video`).
