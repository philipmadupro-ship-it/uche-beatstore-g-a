# Next missions (plan only)

Written 22 Dec 2026 from the owner's notes. **Nothing here starts until the owner says go.**
Every agent or child session runs on **Sonnet**. The orchestrator reviews each PR and its CI before merging.

## Order

| # | Mission | Size | State |
|---|---|---|---|
| 1 | Versions: from beat to final product | L | wait for go |
| 2 | Named visitors on share links | M | wait for go |
| 3 | Pitch and speed for the listener | M | wait for go |
| 4 | Link previews (cover + title in WhatsApp / iMessage) | S | proposed, not confirmed |
| 5 | Studio | XL | research done below, wait for go |
| 6 | Artist marketplace (projects and songs, Bandcamp style, fewer licences) | XL | **parked by the owner** |

## 1. Versions

**Have:** `track_versions` (number, label, audio, notes, revert), "linked material" (beat, loop, topline, instrumental, version) and `song_beats`. Share pages do not read versions.

**Build**
- One timeline per song: Beat → Demo → Song → Mix → Master → Final. It joins the links and versions that exist; no second system.
- Add a version by dropping a file on the track. Rename it, set its stage, write what changed, mark it current.
- A share link follows the current version, or is pinned to one. The producer chooses.
- Compare two versions at the same position and matched loudness.
- Comments keep the version they were made on.

**Decide first:** may listeners see old versions, or only the current one? (Suggested: current only, unless switched on.)

## 2. Named visitors

**Have:** opens and downloads per link, by anonymous visitor hash. Contact sends are already tied to a person.

**Build**
- A personal link per contact, so activity shows as "Nova played Mix 3 twice".
- Name an unknown visitor yourself ("this is Kilo's manager").
- Optional "Who's listening?" prompt per link, off by default.

**Limit to state in the UI:** the hash comes from the network address. Two people on one wifi look like one visitor, and one person on two networks looks like two. Only personal links are reliable. Names must be covered by the privacy erasure.

## 3. Pitch and speed

**Have:** speed with pitch kept (`playbackRate` + `preservesPitch`) in the dashboard player.

**Build**
- Speed 0.5×–1.5× and pitch ±12 semitones on share pages and the artist portal, with reset. Shows the resulting BPM and key.
- Listening only: downloads stay the original file.

**Risk:** speed is easy. Independent pitch needs live audio processing, which the browser mutes when the file comes from another domain. That is the exact bug fixed in #253, so the file must be served in a way the page may process, with a fallback to normal playback.

## 5. Studio

**Goal:** Logic-style, simple first: open a song, change pitch and speed, cut and move, combine two songs, compressor, EQ, meters, export back as a new version (mission 1).

### The three projects (checked 22 Dec 2026)

| | openDAW (andremichelle) | OpenDaw (glenwrhodes) | Pro Wave (fabox-os) |
|---|---|---|---|
| Runs in a browser | **Yes** (TypeScript) | No: desktop, C++ / Qt / JUCE | No: desktop, Rust / egui |
| Licence | AGPL-3.0-or-later | GPL-3.0 | GPL-3.0 |
| Last commit | 21 Dec 2026 | 1 Nov 2026 | 7 Dec 2026 |
| State | Active | v1, installers for 3 systems | Alpha; its README says development is paused |
| Has what we need | Compressor, EQ, reverb, delay, maximizer, autotune device, tuner | 8 effects, clip editor, piano roll | Logic-style tracks, mixer, piano roll |

### Recommendation
Use **openDAW** as the engine, because it is the only one that runs inside a website. Take **Pro Wave's Logic-style workflow** as the design reference, without copying its code, icons or artwork. Pro Wave and OpenDaw could only be offered as separate desktop downloads.

### How to integrate
1. Host openDAW as its **own app on its own address**, with its source public, and open it from the dashboard. Do not copy its code into this repository.
2. Bridge: "Open in Studio" sends a track in; "Save to U2C" returns the export as a new version.
3. Add a simple mode (pitch, speed, cut, combine, compressor, meters) over the full studio.

### Check before starting
- **Licence.** AGPL asks anyone who runs a modified version for users over a network to offer them its source. Keeping it a separate app is meant to stop that reaching the store's own code. Get this confirmed, or ask the author about other terms, before selling access.
- **Browser isolation.** openDAW's dev setup sets cross-origin isolation headers. Those can break embedded pages, Stripe and cross-domain audio, which is another reason for its own address.
- **What we have.** The current `/studio` has an arrangement, mixer, EQ, compressor and master effects. Decide whether it stays as the simple mode or is replaced.
- **Proof first.** One track in, two songs combined, export back, on the owner's computer. Only then the full build.

## 6. Artist marketplace (parked)
Artists sell songs and projects to fans, Bandcamp style, with few licence choices. Needs its own decisions: payouts to other people, fees, tax, refunds, content rights.

## UI redesign (next, waiting for the design branch)

ChatGPT's version is on `design/beatstore-player` (commit `edbaa9da`), which was not on GitHub as of 23 Dec 2026. Once it is pushed: review it first, then improve it on that branch, with phone and desktop screenshots before any merge.

The owner's brief:

- Glass look, close to Tidal, on full black.
- Better buttons and better dropdowns.
- Text sizes and text spacing made consistent.
- Icons straight, aligned and well placed; nothing looks detached.
- The Library's "Upload beat" button says only "Upload".
- A better player on phones.
