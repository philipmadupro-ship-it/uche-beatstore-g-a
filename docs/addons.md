# Add-ons

An add-on is a tool built elsewhere that lives inside the beatstore's **Catalog → Add-ons** tab. U2C Studio (beat videos) is the first; Cover Art Studio is registered as a built-in one; covers, fashion and others come next. They all follow ONE contract, so the dashboard treats them alike and they stay consistent with each other, with the web app and with any plugin.

## The three rules
1. **Local first.** Every add-on works on the producer's own computer. Opening it, editing and exporting never wait on a server. `manifest.local` is the literal `true`; the schema refuses anything else.
2. **The cloud is a side.** Sending a result to the store, or rendering on a worker, is something the producer chooses to do. `manifest.cloud` lists those optional features (or is `null`). The Add-ons page and the frame say so in the same words for every add-on.
3. **One way to ask for power.** `capabilities` and `tokenScopes` name what the add-on reads and writes. A browser add-on rides the producer's session; a plugin, script or worker uses a personal access token (Settings → Access tokens) with the same scopes against the same HTTP routes. Web and plugin therefore cannot drift: there is one API, one set of rules, one place a check lives.

## The manifest
`src/lib/addons/manifests/<id>.json`, validated by `AddonManifestSchema` (`src/lib/addons/manifest.ts`) when the registry loads, so a bad manifest fails the build.

| Field | Meaning |
|---|---|
| `id` | `a-z0-9-`, 2–40 chars. Also the folder name and the URL: `/addons/<id>`. |
| `name`, `tagline`, `description` | What the Add-ons page shows. |
| `kind` | `embedded`: static files in `public/addons/<id>/`, framed by the dashboard (entry must be `/addons/<id>/index.html`). `native`: a dashboard page of its own (entry is its route, outside `/addons/`). |
| `hub` | Which hub lists it. Only `catalog` today. |
| `opensOn` | `["track"]` if it can be opened on a library beat. The host then adds `?track=<uuid>`. |
| `trackActions` | Entries in the library row's ⋯ menu under **Add-ons**: `{ id, label, shortcut?, path }`, `path` containing `{track}` (a simple `?a=b` query is allowed). Needs `opensOn: ["track"]`. An embedded add-on's entries appear only once it is installed. |
| `capabilities` | `track.read`, `track.audio`, `track.cover`, `output.send`. |
| `outputs` | What it can hand back: `visualizer` today. An output needs `output.send`. Each output kind has its own routes (see `docs/visualizer-api.md`). |
| `local` | Always `true`. |
| `cloud` | `null`, or `{ "features": ["upload", "render", "publish"] }`. `upload` needs `output.send`; `render` needs the `visualizer:render` scope; `publish` sends a beat's video to the producer's own social channel (`docs/youtube-publisher.md`). |
| `tokenScopes` | Scopes a plugin / script of this add-on uses. Empty = browser only. Settings → Access tokens offers a preset per add-on from this (`lib/addons/token-presets.ts`): "<name>: plugin or script" and, when `cloud.features` has `render`, "<name>: render worker". |

## Host ⇄ add-on protocol (embedded add-ons)
`src/lib/addons/protocol.ts`, `window.postMessage` on the same origin, version 1:
- `addon:ready` (add-on → host): started.
- `addon:output` (add-on → host): `{ addonId, kind, trackId, outputId }`, a result is stored. The host shows a toast and a link (`outputHref`).

The host accepts a message only from its own origin, for the add-on it framed, with a valid UUID pair, and only for an output kind the manifest declares. The protocol carries notifications; permission is decided by the server, never by a message.

## Opening an add-on on a beat
`/addons/<id>?track=<uuid>` frames `entry?track=<uuid>`. An embedded add-on loads the beat itself: audio from `/api/audio?src=` (WAV first), the cover from its safe URL, details from `GET /api/tracks/<id>`, all on the producer's own session. U2C Studio does it with a small bridge (`src/lib/addons/studio-bridge`) that drives Studio's existing file inputs and watches its export download, so **Studio's own code is never edited**.

## Keeping the add-on and the app that hosts it in step
The two sides are separate repos, so the contract between them is versioned and each side keeps its half tested. For U2C Studio: the **host API** (`web-app/HOST-API.md` in BEATMAKING-VISUALS: `window.u2cHost`, `u2c:ready`, `u2c:export`) is tested there by `tests/host-api.mjs`; the **bridge** here uses it and falls back to Studio's DOM when a Studio build predates it, so the two can be updated at different times. A change to the host API bumps its `version` and is mirrored in the bridge in the same pair of PRs. Re-run the sync after pulling a new Studio; `check-addon.test.ts` fails a stale build.

## Adding an add-on: checklist
1. **Manifest**: add `src/lib/addons/manifests/<id>.json` and import it in `src/lib/addons/registry.ts`. `npm test` checks it (`addons.test.ts`).
2. **Native?** Build its page under `src/app/(dashboard)/…`, add the route to `src/proxy.ts`'s protected paths and `src/app/robots.ts`. Done: the Add-ons page lists it.
3. **Embedded?** Write a sync script like `scripts/addons/sync-studio.ts` that builds `public/addons/<id>/` including `store-addon.json` (`{ manifest, build }`). Copy only what ships; **never a licensed font** (a file named akira / synkopy). If it sends results, load a bridge that speaks the protocol and uploads through the shared client (`lib/visualizers/client-upload.ts` for videos).
4. **A new output kind?** Add it to `lib/addons/kinds.ts`, give it routes + a contract + an owner-gated stream, a place in `outputHref`, and tests; never invent a parallel upload path.
5. **Conformance**: `node --experimental-strip-types scripts/addons/check-addon.ts` (and `check-addon.test.ts`, which runs it on every built add-on) must pass.
6. **Screenshots** of the Add-ons card and the add-on open on a beat go in the PR (`docs/progress/`).

## U2C Studio specifics
Built by `node --experimental-strip-types scripts/addons/sync-studio.ts --from <BEATMAKING-VISUALS>/web-app`. Its cloud features: `upload` (the panel inside Studio, and `/visualizer/<id>`), `render` (the render worker, `scripts/render-worker/README.md`). A plugin or script uses a token with `visualizer:write` (+ `visualizer:render` for a worker) and the three upload calls in `docs/visualizer-api.md`.

## Built-in tool add-ons (batch videos, promo pack, stems pack)
Three `native` add-ons ship with the app. Their pages sit under prefixes that are already protected (`/visualizer/batch`, `/cover-art/promo`, `/library/stems-pack`), so they needed no `proxy.ts` / robots change.

- **Batch videos** — `POST /api/addons/batch-render` queues one render job per beat (`lib/addons/batch.ts#planBatch`: ≤ 50 per request, duplicates, missing / audio-less beats, a beat already holding 2 open jobs and the per-account cap of 100 open jobs come back as `skipped` with a reason, never silently dropped). `GET ?ids=` reports progress. The Library's selection bar hands its ids over once through `sessionStorage` (`lib/addons/batch-handoff.ts`).
- **Promo pack** — drawn on canvases in the browser (`lib/addons/promo.ts` is the pure layout, `promo-draw.ts` the drawing), zipped with fflate; nothing is uploaded. The QR code points at the beat's public store page; a cover that cannot be read CORS-safe falls back to the deterministic gradient.
- **Stems pack** — `GET /api/tracks/[id]/stems-pack` (owner) and `format=stems_pack` on `/api/store/download-file` (a buyer whose tier has `stems_included`) stream ONE stored zip through `zipStream` + `streamAudioSource`: named stems, the chord MIDI (`chord-midi.ts`) when chords were detected, a README. Naming is pure in `lib/addons/stems-pack.ts`.
- **Presets** — `lib/addons/presets.ts` (kinds `video | promo | stems | publish`, Zod per kind, built-ins + your own). Your own live in `addon_presets` (mig 209, service-role routes `/api/addons/presets{,/[id]}`); before 209 is applied the routes answer `schemaReady: false` / 503 and `useAddonPresets` keeps them in `localStorage` instead.

## YouTube publisher
`youtube-publisher` (native, `/library/publish?track=`, ⋯ → **Publish to YouTube**). Publishes a finished beat to the producer's YouTube channel with the store's title, description, tags, BPM, key and buy link and one of its rendered videos. Local side: the copy is built from a template (preset kind `publish`) and every field can be copied by hand. Cloud side (`publish`): Settings → Connected accounts → Connect YouTube, then a resumable server upload. Migration 211. Setup, Google's limits and how to add TikTok / Reels: `docs/youtube-publisher.md`.
