# Codex Execution Log

## 2026-07-25 - Beatstor Skill System And Initial Audit

### Skills Used

- `skill-creator`: created Codex-compatible skills with frontmatter and UI metadata.
- `repository-audit`: inspected routes, components, hooks, libraries, scripts, dependencies, and existing product architecture.
- `beatstor-design-system`: captured UI constraints for future visual work.
- `audio-player-engineering`: recorded the existing global player architecture as the required direction.
- `marketplace-and-licensing`: mapped current Stripe/cart/license surfaces.
- `database-and-api-architecture`: mapped Supabase/API/contract conventions.
- `qa-and-regression-testing`: selected validation strategy for the skill files.

### Area Inspected

- Product docs: `AGENTS.md`, `CLAUDE.md`, `.claude/skills/*`.
- App routes: `src/app`, including public store, store account/orders, checkout/downloads, share pages, auth pages, dashboard pages, and API routes.
- Components: `src/components`, including player, store, CRM, tracks, projects, playlists, upload, share, UI primitives, and dashboard layout.
- Hooks and libraries: `src/hooks`, `src/lib`, especially player, cart, wishlist, store filters, contacts filters, upload/storage, Stripe, auth ownership, Supabase clients, and tests.
- Runtime config: `package.json`, documented env vars, Vercel cron/deploy notes in `CLAUDE.md`.

### Repository Findings

- The repository is already a mature Antigravity/Beatstor implementation, not a blank marketplace scaffold.
- Stack: Next.js 16, React 19, TypeScript strict, Tailwind 4, Supabase, Cloudflare R2, Stripe, Resend, Zustand, React Query, Zod, Vitest, Playwright, WaveSurfer, Essentia, GSAP.
- Public buyer routes already exist for `/store`, track detail, project detail, checkout, downloads, producer pages, store account, orders, playlists, privacy, and share cards.
- Producer dashboard routes already exist for library, projects, playlists, studio, contacts, campaigns, calendar, links, store editor, sales, analytics, profile, settings, licenses, and offline.
- API coverage is extensive: tracks, projects, playlists, contacts, store catalogue, checkout, promo, delivery, downloads, upload multipart flow, Stripe webhook, Resend webhook, analytics, sales, stems, cron jobs, and diagnostics.
- A persistent player architecture already exists around `src/hooks/usePlayer.ts` and `src/components/player/*`.
- Storefront discovery already has reusable components and pure logic in `src/lib/store/filters.ts`.
- CRM/outreach is substantial and has dedicated helpers and components.
- Supabase migrations are append-only and numerous; migration numbering requires care.

### Changes Made

- Added prompt-requested Codex skills under `.codex/skills/`:
  - `repository-audit`
  - `beatstor-design-system`
  - `responsive-ui-engineering`
  - `audio-player-engineering`
  - `beat-discovery-experience`
  - `marketplace-and-licensing`
  - `producer-dashboard`
  - `upload-and-file-management`
  - `authentication-and-permissions`
  - `database-and-api-architecture`
  - `performance-optimization`
  - `accessibility-and-keyboard-navigation`
  - `qa-and-regression-testing`
  - `ui-polish-review`
- Kept previously created Antigravity-specific skills for product-local routing and deeper workspace memory.
- Added this execution log at `docs/codex-execution-log.md`.

### Problems Discovered

- The official skill validator requires `PyYAML`, which is not installed in either available Python environment.
- The `.codex` directory requires escalated filesystem approval for directory creation in this sandbox.
- The pasted prompt requests a complete marketplace build, but the existing repository already implements many deliverables; future work should improve gaps rather than rebuild working features.

### Problems Fixed

- Created exact skill names requested by the prompt so future turns can invoke them directly.
- Added `agents/openai.yaml` metadata for each skill.
- Logged the initial audit and skill usage as requested by the product prompt.

### Tests Performed

- Manual repository inspection with `find`, `sed`, and `rg`-style file mapping.
- Structural validation planned for all skill files after creation.

### Remaining Concerns

- Full product implementation remains a multi-stage effort. The next stage should use `repository-audit`, `beat-discovery-experience`, `audio-player-engineering`, `marketplace-and-licensing`, and `qa-and-regression-testing` to pick one concrete product area, compare it against the prompt, and improve it without duplicating existing code.

## 2026-07-25 - Store Discovery Shareable URL State

### Skills Used

- `repository-audit`: confirmed the public store already has catalogue routes, server query params, facets, cards, player integration, wishlist, cart, and skeleton states.
- `beat-discovery-experience`: selected URL-restorable discovery state as the next prompt-aligned improvement.
- `responsive-ui-engineering`: preserved the existing mobile filter drawer and desktop sidebar while avoiding layout changes.
- `qa-and-regression-testing`: ran focused store tests and TypeScript.

### Area Inspected

- `src/app/store/page.tsx`
- `src/components/store/StoreSidebar.tsx`
- `src/lib/store/filters.ts`
- `src/lib/store/filters.test.ts`

### Changes Made

- Added `src/lib/store/url-state.ts` to parse and serialize public store filter/search URL state.
- Added `src/lib/store/url-state.test.ts` covering valid params, invalid enum fallback, unrelated param preservation, and filter reset cleanup.
- Updated `/store` to hydrate search/filter/sort/range state from query params on page load.
- Updated `/store` to keep the URL synchronized as filters change, preserving unrelated params such as checkout return values.

### Problems Discovered

- Public search results were only partially shareable: `/api/store` accepted query params, but the page did not restore user-entered filter state from the URL.
- Internal track type filtering supports `beat` and `instrumental`, while the public UI exposes the combined `beats` filter. TypeScript caught this mismatch during URL helper wiring.

### Problems Fixed

- Shared URLs such as `/store?q=dark&type=beats&genre=Trap&sort=popular` now restore the visible store controls and results.
- The URL helper is constrained to the public type filter vocabulary: `all`, `beats`, `song`, `remix`.

### Tests Performed

- `npm test -- src/lib/store/url-state.test.ts src/lib/store/filters.test.ts` - passed, 20 tests.
- `npx tsc --noEmit` - passed.

### Remaining Concerns

- Browser verification across mobile filter drawer breakpoints was not run in this pass.
- Search suggestions, recent searches, and explicit empty-state suggestions remain future discovery improvements from the full Beatstor prompt.

## 2026-07-25 - Store Search Suggestions And Recent Searches

### Skills Used

- `beat-discovery-experience`: selected search suggestions and recent searches from the full prompt's discovery requirements.
- `beatstor-design-system`: kept the suggestion panel compact, token-mapped, and aligned with the existing sticky store toolbar.
- `responsive-ui-engineering`: avoided changing the toolbar layout; the popover stays inside the existing responsive search container.
- `accessibility-and-keyboard-navigation`: added combobox/listbox semantics, Escape handling, Enter-to-apply, and button-based suggestions.
- `qa-and-regression-testing`: ran focused helper tests and TypeScript.

### Area Inspected

- `src/app/store/page.tsx`
- `src/components/store/StoreSidebar.tsx`
- `src/components/ui/Dropdown.tsx`
- `src/components/ui/Popover.tsx`
- Existing search/filter helpers under `src/lib/store`

### Changes Made

- Added `src/lib/store/search-suggestions.ts` for pure recent-search normalization and catalogue suggestion generation.
- Added `src/lib/store/search-suggestions.test.ts`.
- Updated `/store` search to persist recent searches in localStorage under `antigravity-store-recent-searches`.
- Added a compact suggestion popover under the store search input with recent, track, genre, mood, key, and tag suggestions.
- Added Enter-to-apply and Escape-to-close behavior for the search input.

### Problems Discovered

- The store search input had debounce and URL state, but no visible suggestion or recent-search recovery layer.
- There was no existing store-specific recent-search helper, so the state logic needed to live in a new pure module rather than the page component.

### Problems Fixed

- Buyers now see recent searches when focusing an empty search input.
- Buyers now see catalogue-derived suggestions while typing.
- Applying a suggestion immediately updates the visible search state and URL synchronization path already added in the prior pass.

### Tests Performed

- `npm test -- src/lib/store/search-suggestions.test.ts src/lib/store/url-state.test.ts src/lib/store/filters.test.ts` - passed, 24 tests.
- `npx tsc --noEmit` - passed.

### Remaining Concerns

- Browser verification was not run for the popover at mobile widths.
- Arrow-key listbox navigation is not implemented yet; suggestions are button-operable and Enter applies the typed query.
- Trending searches still depend on future analytics/product decisions.

## 2026-07-25 - Store Search Keyboard Navigation And Empty-State Recovery

### Skills Used

- `beat-discovery-experience`: continued the prompt's discovery/search requirement by making suggestions easier to apply and no-results states more useful.
- `accessibility-and-keyboard-navigation`: added active descendant wiring and ArrowUp/ArrowDown/Home/End keyboard navigation for search suggestions.
- `responsive-ui-engineering`: kept the empty-state action chips wrapping inside the existing listing column.
- `beatstor-design-system`: used existing warm dark tokens, compact buttons, and small uppercase metadata labels.
- `qa-and-regression-testing`: ran focused store tests and TypeScript.

### Area Inspected

- `src/app/store/page.tsx`
- `src/lib/store/search-suggestions.ts`
- `src/lib/store/search-suggestions.test.ts`

### Changes Made

- Added highlighted suggestion state to the store search combobox.
- Added `aria-activedescendant` and `aria-selected` to connect the search input with the active listbox option.
- Added ArrowDown, ArrowUp, Home, End, Enter, and Escape behavior for the suggestion list.
- Improved the no-results state with actionable `Browse <genre>` / `Browse <mood>` recovery buttons based on available facets.

### Problems Discovered

- The suggestion popover was button-operable, but keyboard users could not move through suggestions with arrow keys.
- The empty state only offered reset, even when the store had useful genre or mood facets available.

### Problems Fixed

- Keyboard users can now highlight a suggestion and apply it with Enter.
- No-results recovery can now switch directly to a suggested genre or mood and clear conflicting filters.

### Tests Performed

- `npm test -- src/lib/store/search-suggestions.test.ts src/lib/store/url-state.test.ts src/lib/store/filters.test.ts` - passed, 24 tests.
- `npx tsc --noEmit` - passed.

### Remaining Concerns

- Browser/mobile visual verification still has not been run for the search popover.
- Suggestion rows do not yet scroll the active descendant into view if the list grows beyond the visible panel.
- Trending searches remain a future analytics-backed feature.

## 2026-07-25 - Global Player Buffering And Stream Error State

### Skills Used

- `audio-player-engineering`: inspected `usePlayer`, `PlayerBar`, `SimpleAudioEngine`, and `MediaSessionBridge` before touching playback.
- `accessibility-and-keyboard-navigation`: kept feedback visible in the existing player controls instead of relying on hidden console failures.
- `qa-and-regression-testing`: added player-store regression coverage and ran focused audio tests plus TypeScript.

### Area Inspected

- `src/hooks/usePlayer.ts`
- `src/components/player/PlayerBar.tsx`
- `src/components/player/SimpleAudioEngine.tsx`
- `src/components/player/MediaSessionBridge.tsx`

### Changes Made

- Added centralized `isBuffering` and `playbackError` state to the global player store.
- Updated track changes, queue navigation, repeat-one restart, and previous-track navigation to set buffering and clear stale errors.
- Updated the headless `SimpleAudioEngine` to report load, waiting, can-play, playing, pause, ended, play rejection, and stream error states.
- Updated the bottom `PlayerBar` to show `Buffering...`, a spinner, and a compact stream-unavailable state when playback fails.
- Added `src/hooks/usePlayer.test.ts` covering buffering start, playback error state, and retry error clearing.

### Problems Discovered

- The audio engine previously swallowed play/load failures, so buyers could tap a broken preview and receive no visible feedback.
- There was no centralized failure state for player UI to consume.
- The player store had no direct regression tests.

### Problems Fixed

- Failed streams now surface as `Preview stream unavailable. Try another beat.` in global state and visible player UI.
- Autoplay/user-gesture play rejections now leave a user-readable retry message instead of silently doing nothing.
- Buffering state now appears when the selected track is loading and clears on playable/playing/pause/end/error transitions.

### Tests Performed

- `npm test -- src/hooks/usePlayer.test.ts src/lib/audio/shuffle.test.ts src/lib/audio/cdn.test.ts` - passed, 19 tests.
- `npx tsc --noEmit` - passed.

### Remaining Concerns

- Real browser playback verification was not run in this pass.
- The visible player still does not expose a dedicated retry button separate from the existing play button.
- Buffering and stream-error visuals should be checked on mobile widths against the compact pill layout.

## 2026-07-25 - Cart And Checkout License Terms Acknowledgement

### Skills Used

- `marketplace-and-licensing`: inspected cart state, cart drawer, checkout page, and checkout API before changing commerce UI.
- `database-and-api-architecture`: verified the server route remains authoritative for price, availability, seller, license tier, and download-grant decisions.
- `accessibility-and-keyboard-navigation`: added real checkbox controls with labels, descriptions, disabled submit states, and alert text.
- `qa-and-regression-testing`: ran focused checkout/promo/discount tests and TypeScript.

### Area Inspected

- `src/hooks/useCart.ts`
- `src/components/store/CartDrawer.tsx`
- `src/app/store/checkout/page.tsx`
- `src/app/api/store/checkout/route.ts`

### Changes Made

- Added a required license/digital-delivery acknowledgement to the cart drawer before routing to `/store/checkout`.
- Added a required license/digital-delivery acknowledgement to the checkout contact form before initializing Stripe.
- Kept the acknowledgement client-side only; checkout still relies on the server to recalculate trusted values and verify exclusive availability.
- Added explanatory copy that selected license tiers, project bundle access, digital delivery, and exclusive availability are verified before payment.

### Problems Discovered

- The cart drawer allowed buyers to proceed to checkout without acknowledging license terms.
- Direct `/store/checkout` visits could initialize Stripe after email entry without any explicit terms acknowledgement.
- The server route already recalculates prices and verifies availability, so the gap was user-facing clarity rather than backend trust.

### Problems Fixed

- Buyers now must acknowledge license and delivery terms before advancing from the cart drawer.
- Buyers now must acknowledge license and delivery terms before Stripe session initialization on the checkout page.
- Disabled states and alert text make the gate explicit without using dark patterns.

### Tests Performed

- `npm test -- src/app/api/store/checkout/route.test.ts src/app/api/store/promo/route.test.ts src/lib/store/discount.test.ts src/lib/store/license-type.test.ts` - passed, 41 tests.
- `npx tsc --noEmit` - passed.

### Remaining Concerns

- Browser verification was not run for the drawer checkbox or checkout form on mobile.
- No React component test exists for the checkbox gating because this repo does not currently use a React component testing harness.
- License comparison depth can still be improved in future passes.

## 2026-07-25 - Store Browser Verification And LCP Image Patch

### Skills Used

- `qa-and-regression-testing`: started the local app, ran browser verification, captured console/page errors, ran focused tests, and ran TypeScript.
- `responsive-ui-engineering`: checked mobile and desktop store viewports for horizontal overflow and mobile filter drawer behavior.
- `accessibility-and-keyboard-navigation`: verified search suggestions expose active descendant state after keyboard navigation.
- `performance-optimization`: fixed the browser-reported LCP image warning by marking the first above-the-fold featured cover as priority.

### Area Inspected

- `/store?q=dark&type=beats&sort=popular` in Chromium at 390x844 and 1280x900.
- `src/components/store/FeaturedPlaylistsStrip.tsx`
- Current store search suggestion and mobile filter behavior.

### Changes Made

- Marked the first project-mode featured cover and first playlist cover as `priority` through the existing `CoverImage` API.
- Updated `src/lib/sentry.ts` so optional `@sentry/nextjs` loading is hidden from the bundler when the package is not installed.
- Saved a mobile filter verification screenshot at `test-results/store-mobile-filters.png`.

### Problems Discovered

- Initial browser verification reported a Next.js warning: the above-the-fold LCP cover image was lazy-loaded.
- The first mobile filter check used a strict locator that matched both the hidden desktop/sidebar copy and mobile drawer copy; a narrower check confirmed the drawer opens.
- Dev server logs reported a missing optional `@sentry/nextjs` package after previous work whenever a Sentry DSN was present.
- `npm run build` fails inside the restricted sandbox because Turbopack tries to bind an internal port while processing CSS; the same build succeeds when approved outside the sandbox.

### Problems Fixed

- The LCP warning no longer appears after setting priority on first featured covers.
- The missing optional Sentry package warning no longer appears in the production build output.
- Verified no horizontal overflow at mobile or desktop store widths.
- Verified search suggestions render and `aria-activedescendant` is set after ArrowDown.
- Verified mobile filter drawer opens.

### Tests Performed

- Browser verification via headless Chromium:
  - Mobile 390x844: status 200, no overflow, suggestions visible, active descendant set, filters opened, no console/page errors.
  - Desktop 1280x900: status 200, no overflow, suggestions visible, active descendant set, no console/page errors.
- `npm test -- src/lib/store/search-suggestions.test.ts src/lib/store/url-state.test.ts src/lib/store/filters.test.ts src/hooks/usePlayer.test.ts src/app/api/store/checkout/route.test.ts src/app/api/store/promo/route.test.ts src/lib/store/discount.test.ts src/lib/store/license-type.test.ts` - passed, 68 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/lib/sentry.ts src/components/store/FeaturedPlaylistsStrip.tsx src/lib/store/search-suggestions.ts src/lib/store/url-state.ts src/hooks/usePlayer.test.ts src/lib/store/search-suggestions.test.ts src/lib/store/url-state.test.ts` - passed.
- `npm run build` - passed outside the restricted sandbox after Turbopack port-binding approval.

### Remaining Concerns

- Browser verification has not yet covered the checkout terms checkbox flow or player buffering/error states.
- Production build still reports existing Turbopack NFT tracing warnings from `src/lib/audio/convert.ts` through `next.config.ts`.
- Full `npm run lint` currently scans generated `.claude/worktrees/*/.next` output and reports thousands of pre-existing generated/worktree issues, so targeted lint was used for the files touched in this pass.
- The broader product prompt still requires additional passes across upload, buyer library, producer dashboard, accessibility, performance, and release readiness.

## 2026-07-25 - Checkout Browser Verification And QA Signal Cleanup

### Skills Used

- `qa-and-regression-testing`: verified the cart/checkout acknowledgement flow in Chromium, ran focused tests, type-checking, touched-file lint, and production build.
- `marketplace-and-licensing`: checked the buyer cart and checkout gates around selected license tiers and digital delivery terms.
- `accessibility-and-keyboard-navigation`: verified the checkbox gates use real labeled controls and disabled submit states.
- `performance-optimization`: fixed the Next.js smooth-scroll route-transition warning while preserving the prompt-required store scroll behavior.

### Area Inspected

- `eslint.config.mjs`
- `src/app/layout.tsx`
- `src/components/store/CartDrawer.tsx`
- `src/app/store/checkout/page.tsx`
- `src/components/player/PlayerBar.tsx`
- `src/components/player/SimpleAudioEngine.tsx`
- `src/hooks/usePlayer.ts`

### Changes Made

- Added `.claude/**`, `.codex/**`, and `.kilo/**` to ESLint global ignores so local agent skills, generated worktrees, and cached `.next` output are not linted as active app source.
- Replaced the player store's `undefined as any` storage fallback with a typed no-op `StateStorage` for server-side persistence setup.
- Removed unnecessary `any` casts around `Track.scale` in the player bar.
- Replaced the now-playing portal mount effect with `useSyncExternalStore`, avoiding a React lint error without changing the portal behavior.
- Removed a stale eslint-disable comment in `SimpleAudioEngine`.
- Added `data-scroll-behavior="smooth"` to the root `<html>` element to make the app's intentional smooth scrolling explicit to Next.js route transitions.

### Problems Discovered

- `npm run lint` was scanning `.claude/worktrees` and `.kilo/worktrees`, including generated `.next` output and copied source, creating noisy duplicated failures.
- After ignoring local worktree artifacts, the active app still has 698 pre-existing lint errors, mostly broad `no-explicit-any` debt and a few React hook lint violations outside this pass.
- Browser verification showed Next.js's `missing-data-scroll-behavior` warning because the app intentionally uses CSS smooth scrolling.

### Problems Fixed

- Full lint output now reflects the active app instead of duplicated local worktree caches.
- Touched player/store files now pass targeted ESLint with no errors.
- Cart drawer checkout stays disabled until the buyer checks `License terms`.
- Checkout page payment continuation stays disabled until the buyer checks `License and delivery terms`.
- The smooth-scroll route-transition warning is addressed at the root layout.

### Tests Performed

- Browser verification via headless Chromium with seeded persisted cart:
  - Cart drawer: checkout disabled before terms acknowledgement, enabled after acknowledgement.
  - Checkout page: `Continue to Payment` disabled before license/delivery acknowledgement, enabled after acknowledgement.
  - Seeded cart item rendered on checkout.
  - No browser console errors or page errors were captured.
- `npm test -- src/lib/store/search-suggestions.test.ts src/lib/store/url-state.test.ts src/lib/store/filters.test.ts src/hooks/usePlayer.test.ts src/app/api/store/checkout/route.test.ts src/app/api/store/promo/route.test.ts src/lib/store/discount.test.ts src/lib/store/license-type.test.ts` - passed, 68 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint eslint.config.mjs src/app/layout.tsx src/app/store/page.tsx src/app/store/checkout/page.tsx src/components/store/CartDrawer.tsx src/components/store/FeaturedPlaylistsStrip.tsx src/components/player/PlayerBar.tsx src/components/player/SimpleAudioEngine.tsx src/hooks/usePlayer.ts src/lib/sentry.ts src/lib/store/search-suggestions.ts src/lib/store/url-state.ts src/hooks/usePlayer.test.ts src/lib/store/search-suggestions.test.ts src/lib/store/url-state.test.ts` - passed with warnings only.
- `npm run build` - passed outside the restricted sandbox after Turbopack port-binding approval.

### Remaining Concerns

- Full `npm run lint -- --quiet` still fails on 698 active-source errors that predate this pass.
- Touched-file lint still reports warning-only `<img>` optimization opportunities and one existing `PlayerBar` exhaustive-deps warning.
- Production build still reports existing Turbopack NFT tracing warnings from `src/lib/audio/convert.ts` through `next.config.ts`.
- Browser verification has not yet covered live player buffering/error states.
- The broader product prompt still requires additional passes across upload, buyer library, producer dashboard, accessibility, performance, and release readiness.

## 2026-07-25 - Audio Build Trace And Analyze Route Cleanup

### Skills Used

- `upload-and-file-management`: focused on the upload/analyze/preview generation path used after track uploads.
- `performance-optimization`: investigated the production build's Turbopack NFT tracing warnings around ffmpeg preview conversion.
- `qa-and-regression-testing`: ran focused lint, TypeScript, upload/analyze route tests, audio preview tests, and production build.

### Area Inspected

- `next.config.ts`
- `src/lib/audio/convert.ts`
- `src/app/api/tracks/[id]/analyze/route.ts`
- Existing upload/analyze/audio tests under `src/app/api/upload/*`, `src/app/api/tracks/[id]/analyze`, and `src/lib/audio`.

### Changes Made

- Updated `src/lib/audio/convert.ts` dynamic Node built-in imports to explicit `node:` specifiers for `child_process`, `fs`, `path`, `os`, and `crypto`.
- Removed an obsolete TypeScript suppression above the `turbopack` config in `next.config.ts`; Next 16.2.2 now types this config shape without an override.
- Reworked the analyze route's preview-column retry to copy and delete optional preview fields instead of destructuring into unused throwaway variables.

### Problems Discovered

- Turbopack still reports `Encountered unexpected file in NFT list` warnings for `next.config.ts` through `src/lib/audio/convert.ts` during production builds.
- Adding the suggested `turbopackIgnore` comment to `root: process.cwd()` did not reduce the warning and was backed out.
- The warning count varies by route trace between builds even when the underlying warning class is the same.

### Problems Fixed

- Focused audio/config lint now passes with no errors.
- The analyze route no longer has unused-variable warnings in its schema-cache retry path.
- The config no longer carries an unnecessary TypeScript suppression.

### Tests Performed

- `npx eslint next.config.ts src/lib/audio/convert.ts 'src/app/api/tracks/[id]/analyze/route.ts' src/app/api/cron/backfill-previews/route.ts` - passed.
- `npx tsc --noEmit` - passed.
- `npm test -- src/lib/store/search-suggestions.test.ts src/lib/store/url-state.test.ts src/lib/store/filters.test.ts src/hooks/usePlayer.test.ts src/app/api/store/checkout/route.test.ts src/app/api/store/promo/route.test.ts src/lib/store/discount.test.ts src/lib/store/license-type.test.ts src/lib/audio/shuffle.test.ts src/lib/audio/cdn.test.ts` - passed, 84 tests.
- `npm test -- 'src/app/api/tracks/[id]/analyze/route.test.ts' src/lib/audio/preview.test.ts src/app/api/upload/init/route.test.ts src/app/api/upload/part/route.test.ts src/app/api/upload/complete/route.test.ts` - passed, 28 tests.
- `npm run build` - passed outside the restricted sandbox after Turbopack port-binding approval.

### Remaining Concerns

- Production build still reports the same Turbopack NFT tracing warning class around `src/lib/audio/convert.ts` and `next.config.ts`.
- Full active-source lint still has broad pre-existing debt outside this pass.
- Browser verification has not yet covered live player buffering/error states.
- The broader product prompt still requires additional passes across upload, buyer library, producer dashboard, accessibility, performance, and release readiness.

## 2026-07-25 - Cart Player Storefront Lint And Cover Optimization

### Skills Used

- `marketplace-and-licensing`: focused on cart telemetry and checkout-facing order summary behavior.
- `audio-player-engineering`: cleaned player store/server persistence and preloading hook lint in the global player path.
- `performance-optimization`: replaced safe storefront/player cover-art `<img>` usage with the local `CoverImage` next/image helper.
- `qa-and-regression-testing`: ran focused lint, store/player tests, TypeScript, and production build.

### Area Inspected

- `src/hooks/useCart.ts`
- `src/components/player/PlayerBar.tsx`
- `src/app/store/page.tsx`
- `src/app/store/checkout/page.tsx`
- `src/components/ui/CoverImage.tsx`

### Changes Made

- Replaced `useCart`'s server-side `undefined as any` persistence fallback with a typed no-op `StateStorage`.
- Removed unnecessary `Track` casts in cart funnel telemetry metadata; `Track.user_id` is already typed.
- Updated the player preloading effect dependency list so it satisfies React hook lint without changing the preload conditions.
- Swapped daily-pick, project, checkout-summary, and player cover-art renderings from raw `<img>` tags to the existing `CoverImage` helper where the parent layout safely supports `next/image fill`.

### Problems Discovered

- The cart/player/storefront focused lint slice had three blocking lint errors in `useCart`.
- The same slice had seven cover-art image optimization warnings across `/store`, checkout, and the player.

### Problems Fixed

- `useCart` now passes lint without `any` casts.
- The cart/player/storefront focused lint slice now passes with zero errors and zero warnings.
- Above-the-fold daily-pick cover art uses optimized priority image loading through `CoverImage`.

### Tests Performed

- `npx eslint src/hooks/useCart.ts src/hooks/usePlayer.ts src/components/player/PlayerBar.tsx src/components/player/SimpleAudioEngine.tsx src/components/store/CartDrawer.tsx src/components/store/FeaturedPlaylistsStrip.tsx src/app/store/page.tsx src/app/store/checkout/page.tsx` - passed with zero warnings.
- `npm test -- src/lib/store/search-suggestions.test.ts src/lib/store/url-state.test.ts src/lib/store/filters.test.ts src/hooks/usePlayer.test.ts src/app/api/store/checkout/route.test.ts src/app/api/store/promo/route.test.ts src/lib/store/discount.test.ts src/lib/store/license-type.test.ts src/lib/audio/shuffle.test.ts src/lib/audio/cdn.test.ts` - passed, 84 tests.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed outside the restricted sandbox after Turbopack port-binding approval.

### Remaining Concerns

- Production build still reports the known Turbopack NFT tracing warning class around `src/lib/audio/convert.ts` and `next.config.ts`.
- Full active-source lint still has broad pre-existing debt outside the cleaned cart/player/storefront slice.
- Browser verification has not yet covered live player buffering/error states after the `CoverImage` player substitutions.
- The broader product prompt still requires additional passes across upload, buyer library, producer dashboard, accessibility, performance, and release readiness.

## 2026-07-25 - De Roche Creative-System Foundation

### Skills Used

- `skill-creator`: created prompt-required Codex skills with frontmatter and UI metadata.
- `de-roche-visual-system`: established dark earth-and-stone primitives, semantic colours, and archive theme direction.
- `cover-waveform-player`: captured player preset requirements while preserving the existing one-engine audio architecture.
- `cover-art-generator`: recorded the constrained modular artwork system as a reusable workflow.
- `design-system-configurator`: created central theme/preset entry points for future component migration.
- `qa-and-regression-testing`: ran focused design-token tests and TypeScript.

### Area Inspected

- Prompt attachment: De Roche dark luxury art direction, audio-visual player, and modular creative system.
- `src/app/globals.css`
- `src/lib/theme/colors.ts`
- `public/fonts/*`
- `src/hooks/usePlayer.ts`
- `src/components/player/*`
- `src/lib/audio/*`

### Changes Made

- Added new prompt-required Codex skills:
  - `de-roche-visual-system`
  - `cover-waveform-player`
  - `cover-art-generator`
  - `competitor-feature-audit`
  - `design-system-configurator`
- Added central De Roche design-system files:
  - `src/design-system/foundations/colors.ts`
  - `src/design-system/foundations/typography.ts`
  - `src/design-system/themes/de-roche-night.ts`
  - `src/design-system/themes/de-roche-archive.ts`
  - `src/design-system/themes/index.ts`
  - `src/design-system/presets/player-presets.ts`
  - `src/design-system/index.ts`
- Added `src/design-system/themes/index.test.ts` for token and preset regression coverage.
- Added De Roche primitive, semantic, waveform, and archive theme CSS variables to `src/app/globals.css`.
- Added `docs/design-system/de-roche.md` documenting token entry points, current audit findings, safe edits, and remaining work.

### Problems Discovered

- Existing app tokens already use several semantic names such as `--text-primary`, so the De Roche layer needs to coexist with legacy compatibility aliases during migration.
- The current player already uses one central audio state and `SimpleAudioEngine`; the prompt's player work should build visual cover-waveform layers on top rather than replacing playback.
- The Prod by Jack audit cannot be performed yet because no exact reference URL has been supplied.

### Problems Fixed

- Created the five missing prompt-required skills so future De Roche, cover-player, cover-generator, competitor-audit, and configurator work can be invoked directly.
- Established editable primitive and semantic design tokens instead of scattered hardcoded De Roche values.
- Added initial De Roche Night and De Roche Archive typed theme objects.
- Added initial player visual presets with reduced-motion fallbacks and low artwork motion strength.

### Tests Performed

- `npm test -- src/design-system/themes/index.test.ts` - passed, 2 tests.
- `npx tsc --noEmit` - passed.

### Remaining Concerns

- Components still need a staged migration from hardcoded warm-dark values to semantic De Roche tokens.
- The cover-waveform renderer itself is not implemented in this pass.
- The development-only design-system control panel is not implemented yet.
- Cover-art generator templates and export presets are not implemented yet.
- Browser screenshot QA against real album covers has not been performed.

## 2026-07-25 - Cover-Waveform Player Foundation

### Skills Used

- `cover-waveform-player`: added a first real-data cover-waveform surface that observes the existing player store and audio engine.
- `de-roche-visual-system`: used De Roche semantic tokens and spectral waveform variables for the visual treatment.
- `design-system-configurator`: reused the central waveform direction and avoided scattering peak normalization logic.
- `accessibility-and-keyboard-navigation`: kept standard controls outside the artwork and exposed the cover waveform seek surface with labels.
- `qa-and-regression-testing`: ran focused waveform/player tests, TypeScript, and targeted lint.

### Area Inspected

- `src/components/player/PlayerBar.tsx`
- `src/components/player/MiniWaveform.tsx`
- `src/hooks/usePlayer.ts`
- `src/lib/audio/peaks.ts`
- Existing player tests under `src/hooks/usePlayer.test.ts`

### Changes Made

- Added `src/lib/audio/visual-peaks.ts` and `src/lib/audio/visual-peaks.test.ts` for shared client-side peak loading, normalization, and deterministic preview fallback shapes.
- Added `src/hooks/useVisualPeaks.ts` to load real `peaks_url` data asynchronously while deriving fallback peaks without effect-driven state resets.
- Added `src/components/player/CoverWaveform.tsx`, a visual-only cover waveform that:
  - Uses real peaks when available.
  - Labels fallback waveform state as `Preview shape`.
  - Uses De Roche spectral waveform variables.
  - Supports seeking through the existing `seekTo` player action.
  - Handles loading, buffering, paused, playing, and error states.
  - Offers retry for stream errors without becoming the only playback control.
- Integrated `CoverWaveform` into the expanded Now Playing overlay in `PlayerBar`.
- Refactored `MiniWaveform` to use the shared visual peak helper functions.

### Problems Discovered

- `MiniWaveform` duplicated peak loading, resampling, and synthetic fallback logic.
- The older `MiniWaveform` reset effect tripped React's `set-state-in-effect` lint rule once targeted lint was run.
- The prompt's "no fake waveform" requirement needs a practical UI distinction because the app still needs graceful visuals when legacy tracks do not have `peaks_url` yet.

### Problems Fixed

- Waveform normalization now has a single shared client helper path.
- The expanded player cover now becomes an audio-visual surface using real peak data when present.
- Targeted React lint errors were resolved by deriving fallback peaks with `useMemo` and setting state only from async peak fetches.

### Tests Performed

- `npm test -- src/lib/audio/visual-peaks.test.ts src/design-system/themes/index.test.ts src/hooks/usePlayer.test.ts` - passed, 8 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/components/player/CoverWaveform.tsx src/components/player/MiniWaveform.tsx src/components/player/PlayerBar.tsx src/hooks/useVisualPeaks.ts src/lib/audio/visual-peaks.ts src/lib/audio/visual-peaks.test.ts` - passed.

### Remaining Concerns

- Browser visual QA has not yet inspected the new cover-waveform overlay with real album covers.
- Frequency-band analysis is not implemented; the first pass maps peak bars to a restrained spectral sequence.
- The mini-player artwork remains static; full cover treatment is currently in the expanded player only, matching the mobile performance guidance.
- Artwork luminance/text-heavy safety detection and view-original controls still need implementation.

## 2026-07-25 - Cover Artwork Safety Controls

### Skills Used

- `cover-waveform-player`: added adaptive cover protection and a view-original escape hatch to the cover-waveform surface.
- `de-roche-visual-system`: kept the treatment restrained, token-driven, and focused on preserving artwork clarity.
- `accessibility-and-keyboard-navigation`: made the original/treatment toggle a real labeled button with pressed state and focus ring.
- `qa-and-regression-testing`: ran focused tests, TypeScript, and targeted lint.

### Area Inspected

- `src/components/player/CoverWaveform.tsx`
- `src/components/player/PlayerBar.tsx`
- `src/lib/audio/cover-color.ts`

### Changes Made

- Added `src/lib/audio/artwork-safety.ts` and `src/lib/audio/artwork-safety.test.ts`.
- Added deterministic artwork-tone treatment based on extracted RGB cover colour:
  - Dark cover protection.
  - Bright cover protection.
  - Balanced midtone protection.
  - Conservative unknown fallback.
- Updated `CoverWaveform` to:
  - Adapt overlay strength, waveform underlay, and played-bar opacity based on cover tone.
  - Add a `View original` / `Show treatment` toggle.
  - Hide waveform and metadata treatment while original artwork is being viewed.
  - Surface the active protection label in the player metadata row.
- Passed the already-extracted ambient cover colour from `PlayerBar` into `CoverWaveform`.

### Problems Discovered

- The cover-waveform surface had no way to temporarily disable the presentation treatment.
- Artwork safety needed to reuse the existing cover-colour extraction rather than drawing the image a second time.

### Problems Fixed

- Producers/listeners can now view the original cover in the expanded player without stopping playback or mutating the uploaded image.
- Bright and dark cover treatments now receive different overlay/waveform protection settings.

### Tests Performed

- `npm test -- src/lib/audio/artwork-safety.test.ts src/lib/audio/visual-peaks.test.ts src/design-system/themes/index.test.ts src/hooks/usePlayer.test.ts` - passed, 12 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/components/player/CoverWaveform.tsx src/components/player/MiniWaveform.tsx src/components/player/PlayerBar.tsx src/hooks/useVisualPeaks.ts src/lib/audio/artwork-safety.ts src/lib/audio/artwork-safety.test.ts src/lib/audio/visual-peaks.ts src/lib/audio/visual-peaks.test.ts` - passed.

### Remaining Concerns

- Text-heavy artwork detection is not implemented yet.
- Browser screenshot QA with real album covers is still required.
- The view-original control is local to the expanded player; a producer-level disable/preference is still future work.

## 2026-07-25 - Development Design-System Lab

### Skills Used

- `design-system-configurator`: created a development-only surface for theme, token, waveform palette, typography, and player preset inspection.
- `de-roche-visual-system`: previewed De Roche Night and Archive theme semantics without exposing the lab publicly.
- `accessibility-and-keyboard-navigation`: kept controls as semantic buttons and avoided adding public navigation.
- `qa-and-regression-testing`: ran focused tests, TypeScript, and targeted lint.

### Area Inspected

- `src/app/layout.tsx`
- `src/proxy.ts`
- `src/design-system/themes/index.ts`
- `src/design-system/presets/player-presets.ts`
- `docs/design-system/de-roche.md`

### Changes Made

- Added `src/app/dev/design-system/page.tsx`.
- Added `src/design-system/dev-access.ts` and `src/design-system/dev-access.test.ts`.
- The lab previews:
  - De Roche Night theme.
  - De Roche Archive theme.
  - Semantic colour variables.
  - Existing typography roles.
  - De Roche Spectrum waveform palette.
  - Player cover-waveform presets.
- The lab route returns 404 in production via `canAccessDesignSystemLab()`.
- Updated `docs/design-system/de-roche.md` with the lab entry point and guard.

### Problems Discovered

- There was no existing `/dev` route or design-system preview surface.
- The prompt-required design control panel should begin as a protected preview before adding mutable/exportable controls.

### Problems Fixed

- Added the first development-only design-system control surface.
- Added regression coverage for production blocking.

### Tests Performed

- `npm test -- src/design-system/dev-access.test.ts src/design-system/themes/index.test.ts` - passed, 4 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/dev/design-system/page.tsx src/design-system/dev-access.ts src/design-system/dev-access.test.ts src/design-system/themes/index.ts src/design-system/presets/player-presets.ts` - passed.

### Remaining Concerns

- The lab is currently a static preview, not a live control panel.
- Temporary browser-state controls and configuration export are still needed.
- Browser verification for `/dev/design-system` has not been run.

## 2026-07-25 - Interactive Design-System Lab Controls

### Skills Used

- `design-system-configurator`: converted the lab from a static preview into a temporary browser-state control panel.
- `de-roche-visual-system`: added theme and accent studies for De Roche Night, Archive, original champagne, and luxury beige.
- `cover-waveform-player`: exposed player preset switching for spectral mask and scanline modes.
- `qa-and-regression-testing`: ran focused tests, TypeScript, and targeted lint.

### Area Inspected

- `src/app/dev/design-system/page.tsx`
- `src/design-system/index.ts`
- `src/design-system/foundations/colors.ts`
- `src/design-system/dev-access.ts`

### Changes Made

- Added `src/app/dev/design-system/DesignSystemLabClient.tsx`.
- Kept `src/app/dev/design-system/page.tsx` as a server-side production guard and metadata shell.
- Added temporary browser-state controls for:
  - Theme.
  - Accent study.
  - Motion mode.
  - Player preset.
- Added an export JSON preview containing selected theme, accent, motion, CSS variables, and player preset.
- Updated `docs/design-system/de-roche.md`.

### Problems Discovered

- The first lab version was useful for inspection but did not satisfy the prompt's configurator direction yet.

### Problems Fixed

- The lab now allows temporary configuration changes and exposes a commit-ready configuration object in the page.

### Tests Performed

- `npm test -- src/design-system/dev-access.test.ts src/design-system/themes/index.test.ts` - passed, 4 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/dev/design-system/page.tsx src/app/dev/design-system/DesignSystemLabClient.tsx src/design-system/dev-access.ts src/design-system/dev-access.test.ts src/design-system/themes/index.ts src/design-system/presets/player-presets.ts` - passed.

### Remaining Concerns

- Export is shown as JSON but does not yet have copy/download buttons.
- Browser verification for `/dev/design-system` has not been run.
- The lab controls are temporary page state; they do not yet write to persisted design configuration.

## 2026-07-25 - Player Error-State Browser QA

### Skills Used

- `audio-player-engineering`: verified the single hidden audio engine and player error-state contract.
- `qa-and-regression-testing`: performed a narrow browser regression against the live storefront.

### Area Inspected

- `src/hooks/usePlayer.ts`
- `src/components/player/SimpleAudioEngine.tsx`
- `src/components/player/PlayerBar.tsx`
- `/store` with persisted player state and a synthetic missing preview URL.

### Changes Made

- No code changes were required in this pass; this was a focused browser verification after the player buffering/error work.

### Tests Performed

- Headless Chromium against `http://localhost:3000/store` with a seeded `antigravity-player` localStorage entry for `Browser Broken Beat`.
- Verified the player displayed `Stream unavailable` and `Check source`.
- Verified the seeded track title remained visible, exactly one `<audio>` element was mounted, and the mobile viewport had zero horizontal overflow.
- Verified there were no page exceptions. The only console error was the intentional `404 (Not Found)` for `/missing-browser-test-preview.mp3`.

### Remaining Concerns

- The browser check uses a synthetic missing preview rather than an authenticated real track with a genuine expiring CDN URL.
- Production build still reports the known Turbopack NFT tracing warning class around `src/lib/audio/convert.ts` and `next.config.ts`.
- Full active-source lint still has broad pre-existing debt outside the cleaned storefront/player/cart slices.
- The broader product prompt still requires additional passes across upload, buyer library, producer dashboard, accessibility, performance, and release readiness.

## 2026-07-25 - Upload Drop-Zone Draft And Rejection Recovery

### Skills Used

- `upload-and-file-management`: focused on staging, validation feedback, retry/recovery clarity, and upload-state persistence boundaries.
- `producer-dashboard`: improved the library/project upload entry point without changing owner-gated upload APIs.
- `accessibility-and-keyboard-navigation`: added stable descriptions, alert text, dismissible rejection rows, and live status copy.
- `qa-and-regression-testing`: ran focused upload route/helper tests, lint, TypeScript, build, and an auth-bound browser smoke attempt.

### Area Inspected

- `src/components/upload/DropZone.tsx`
- `src/components/upload/UploadsTray.tsx`
- `src/lib/upload/manager.ts`
- `src/lib/upload/processing.ts`
- `src/app/api/upload/{init,part,complete}/route.test.ts`
- `src/app/(dashboard)/library/page.tsx`
- `src/app/(dashboard)/projects/[id]/page.tsx`

### Changes Made

- Added `src/lib/upload/dropzone-draft.ts` for upload type draft persistence, file-extension normalization, and actionable rejected-file messages.
- Added `src/lib/upload/dropzone-draft.test.ts` covering valid/invalid persisted upload type, extension normalization, and rejection message formatting.
- Updated `DropZone` to restore and persist the producer's selected upload type across dashboard navigation/reloads.
- Updated `DropZone` to render rejected files as persistent, dismissible rows instead of silently dropping them.
- Updated `DropZone` to keep rejected-file errors visible with `role="alert"` and a stable `aria-describedby` help target.
- Guarded asynchronous audio-analysis state updates so navigating away during analysis does not update an unmounted drop-zone component while the global upload manager can still enqueue the files.
- Changed auto-clear behavior so queued/successful upload cards clear after a short delay, while rejected files remain until dismissed.

### Problems Discovered

- The global upload tray already persisted multipart upload sessions and handled interrupted resume, but the pre-upload drop-zone staging state was fully local.
- Rejected files from `react-dropzone` had no durable, actionable UI state in the drop zone.
- The async analysis path could continue calling `setCards` after the drop-zone unmounted.
- A fresh browser context cannot reach `/library` without auth, so full upload UI browser interaction needs an authenticated test state.

### Problems Fixed

- Upload type selection now behaves like a producer draft preference rather than resetting every time the drop zone remounts.
- Producers now see why a dropped file was not queued and can dismiss that individual error.
- Drop-zone analysis updates are now mounted-guarded, preventing stale UI updates during dashboard navigation.
- The helper accepts readonly `react-dropzone` rejection errors, matching the real component API.

### Tests Performed

- `npm test -- src/lib/upload/dropzone-draft.test.ts src/app/api/upload/init/route.test.ts src/app/api/upload/part/route.test.ts src/app/api/upload/complete/route.test.ts` - passed, 18 tests.
- `npx eslint src/components/upload/DropZone.tsx src/lib/upload/dropzone-draft.ts src/lib/upload/dropzone-draft.test.ts` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- Headless Chromium smoke against `/library` confirmed unauthenticated browsers redirect to `/login?next=%2Flibrary` with no page errors; upload controls require an authenticated dashboard state for direct browser interaction.
- `npm run build` - passed outside the restricted sandbox after the expected Turbopack port-binding escalation.

### Remaining Concerns

- Authenticated browser automation still needs a reusable dashboard session fixture to test real drag/drop, invalid file rejection, and interrupted upload resume visually.
- The production build still reports the known Turbopack NFT tracing warnings around `src/lib/audio/convert.ts` and `next.config.ts`.
- Full active-source lint still has broad pre-existing debt outside the focused slices.
- The broader product prompt still requires additional passes across buyer library, dashboard publishing depth, accessibility, performance, visual polish, and release readiness.

## 2026-07-25 - Buyer Library Track Summaries And Session History

### Skills Used

- `marketplace-and-licensing`: improved the buyer account/library surface without trusting client-owned purchase or download data.
- `beat-discovery-experience`: made recently played, favorites, and playlists display real beat summaries instead of opaque track ids.
- `accessibility-and-keyboard-navigation`: used link-based tiles with accessible names, visible focus rings, and unavailable-track fallbacks.
- `qa-and-regression-testing`: added pure helper/session tests, ran touched-file lint, TypeScript, build, and public browser smoke verification.

### Area Inspected

- `src/app/store/account/page.tsx`
- `src/app/store/orders/page.tsx`
- `src/app/store/account/me/page.tsx`
- `src/app/store/account/[token]/page.tsx`
- `src/app/api/store/me/route.ts`
- `src/lib/buyer-session.ts`
- `src/lib/store/track-event.ts`
- `src/hooks/useWishlist.ts`

### Changes Made

- Added `src/lib/store/buyer-library.ts` to build a buyer library response with safe track summaries for history, favorites, and playlists.
- Added `src/lib/store/buyer-library.test.ts` covering track id collection, summary attachment, playlist ordering, and missing-track preservation.
- Added `src/components/store/BuyerLibraryTile.tsx` for consistent account-library tiles with artwork, title, BPM/key/type metadata, and unavailable fallbacks.
- Updated `/api/store/me` to batch-load safe track fields (`id,title,cover_url,type,bpm,key,scale,duration_seconds`) for buyer library rows.
- Updated `/store/account/me` and `/store/account/[token]` so recently played and favorites show beat titles/artwork/metadata instead of shortened ids.
- Updated buyer playlists to show a compact preview of saved beat titles.
- Updated `src/lib/buyer-session.ts` so signed-in persistent buyer accounts can use `/api/store/me?session=1` when no 24-hour token exists.
- Updated `/store/account/me` to set and clear the persistent buyer-session marker on auth success/expiry/sign-out.
- Updated `trackStoreEvent('preview_play', ...)` to also call `logPlay(track_id)`, connecting store playback to the buyer library history path.
- Added `src/lib/buyer-session.test.ts` for token, persistent-session, anonymous no-op, and stale-session clearing behavior.

### Problems Discovered

- The buyer account library existed, but rendered raw track id prefixes for recently played and favorite rows.
- `/api/store/me` returned only track ids, forcing client pages to either show ids or make extra client-side fetches.
- Persistent Supabase buyer accounts did not have the same store-play history logging path as legacy 24-hour magic-link tokens.
- The account pages had focused lint debt: untyped catches, unescaped apostrophes in JSX, and raw project cover `<img>` usage.

### Problems Fixed

- Buyer library rows now show recognizable beat information and link to the corresponding store detail page.
- Account-library data is shaped server-side with a single safe summary query rather than client-side privileged lookups.
- Store preview plays now sync to buyer listening history for both magic-link token buyers and persistent account buyers.
- Touched account pages now pass focused ESLint with zero warnings.

### Tests Performed

- `npm test -- src/lib/store/buyer-library.test.ts src/lib/buyer-session.test.ts src/hooks/useWishlist.test.ts src/lib/buyer-tokens.test.ts` - passed, 19 tests.
- `npx eslint src/lib/store/buyer-library.ts src/lib/store/buyer-library.test.ts src/lib/buyer-session.ts src/lib/buyer-session.test.ts src/lib/store/track-event.ts src/app/api/store/me/route.ts src/app/store/account/me/page.tsx 'src/app/store/account/[token]/page.tsx' src/components/store/BuyerLibraryTile.tsx` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed outside the restricted sandbox.
- Headless Chromium smoke against `/store/account` and `/store/account/not-a-valid-token` verified sign-in and invalid-link states, zero horizontal overflow, and no page exceptions. The invalid token path produced the expected 400 console entry for `/api/store/account/not-a-valid-token`.

### Remaining Concerns

- Authenticated browser automation still needs a reusable buyer account session fixture to verify real `/store/account/me` history/favorite/playlist rendering against live data.
- Local dev server logs existing CSP `script-src eval` reports during browser automation; the smoke did not surface page exceptions.
- The production build still reports the known Turbopack NFT tracing warnings around `src/lib/audio/convert.ts` and `next.config.ts`.
- Full active-source lint still has broad pre-existing debt outside the focused slices.
- The broader product prompt still requires additional passes across dashboard publishing depth, upload browser coverage, accessibility, performance, visual polish, and release readiness.

## 2026-07-25 - Design-System Lab Export Controls

### Skills Used

- `de-roche-visual-system`: kept the export controls aligned with the warm dark semantic token direction.
- `design-system-configurator`: moved export formatting and file naming into a typed helper instead of baking it into the preview page.

### Area Inspected

- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `src/design-system/lab-export.ts`
- `src/lib/clipboard.ts`
- `docs/design-system/de-roche.md`

### Changes Made

- Added `src/design-system/lab-export.ts` for stable JSON export formatting and safe filename generation.
- Added `src/design-system/lab-export.test.ts` for export text and filename behavior.
- Updated the development-only design-system lab to show the generated export filename.
- Added Copy and Download controls using the existing `copyToClipboard` utility and a local JSON blob download.
- Updated the De Roche design-system notes to mark copy/download export controls as implemented.

### Problems Discovered

- The design-system lab already produced the right JSON preview, but it had no direct way to capture the temporary configuration.

### Problems Fixed

- Producers/developers can now copy or download the current theme/accent/motion/player preset configuration from `/dev/design-system`.
- The export text is now generated by a focused helper that can be tested independently of React.

### Tests Performed

- `npm test -- src/design-system/lab-export.test.ts src/design-system/dev-access.test.ts src/design-system/themes/index.test.ts` - passed, 6 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/dev/design-system/page.tsx src/app/dev/design-system/DesignSystemLabClient.tsx src/design-system/lab-export.ts src/design-system/lab-export.test.ts src/design-system/dev-access.ts src/design-system/dev-access.test.ts` - passed with zero warnings.

### Remaining Concerns

- Browser click verification for the copy/download buttons still needs a dev server session.
- Cover-art generator templates and broader component token migration remain future prompt work.

## 2026-07-25 - Cover-Art Template And Export Presets

### Skills Used

- `cover-art-generator`: added constrained, original Beatstor cover templates and format-aware export presets.
- `de-roche-visual-system`: kept cover-art previews within the dark earth-and-stone semantic token system.
- `design-system-configurator`: centralized template and export configuration in typed design-system presets.

### Area Inspected

- `src/design-system/presets/player-presets.ts`
- `src/design-system/index.ts`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `docs/design-system/de-roche.md`

### Changes Made

- Added `src/design-system/presets/cover-art-presets.ts` with six prompt-scoped templates: De Roche Archive, Dark Listening Room, Contact Sheet, Audio Document, Poster Deconstruction, and Image Mask.
- Added eight export presets covering square, streaming, social, YouTube, beat-store card, banner, playlist, and download artwork formats.
- Added editable source configuration creation that preserves source state and derives waveform defaults from the selected template.
- Exported the cover-art registry through `src/design-system/index.ts`.
- Added a `/dev/design-system` preview section for cover templates and export dimensions.
- Updated De Roche design-system documentation to list the new preset entry point.

### Problems Discovered

- The design-system foundation had player presets, but no central cover-art generator registry for template/layout/export decisions.

### Problems Fixed

- Cover-art template identity, metadata layout, waveform style, safe area, texture, blend mode, and export dimensions now have a typed source of truth.
- Future generator UI can consume presets instead of inventing per-component magic values.

### Tests Performed

- `npm test -- src/design-system/presets/cover-art-presets.test.ts src/design-system/lab-export.test.ts src/design-system/dev-access.test.ts src/design-system/themes/index.test.ts` - passed, 9 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/dev/design-system/page.tsx src/app/dev/design-system/DesignSystemLabClient.tsx src/design-system/index.ts src/design-system/presets/cover-art-presets.ts src/design-system/presets/cover-art-presets.test.ts src/design-system/lab-export.ts src/design-system/lab-export.test.ts` - passed with zero warnings.

### Remaining Concerns

- The interactive cover-art editor/canvas has not been built yet.
- Browser visual QA still needs a dev server pass with real uploaded covers.

## 2026-07-25 - Editable Cover-Art Preview

### Skills Used

- `cover-art-generator`: added beginner-style cover controls for template, export format, title, producer, BPM/key, and waveform style.
- `design-system-configurator`: included cover-art source configuration in the design-system lab export.
- `de-roche-visual-system`: kept the preview using semantic De Roche tokens, visible safe areas, and restrained spectral waveform colour.

### Area Inspected

- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `src/design-system/lab-export.ts`
- `src/design-system/lab-export.test.ts`
- `docs/design-system/de-roche.md`

### Changes Made

- Added interactive cover-art controls to `/dev/design-system`.
- Added a live cover preview that adapts to the selected export preset aspect ratio instead of stretching a square design.
- Added a dashed safe-area overlay based on the selected export preset.
- Added waveform-style controls and metadata-driven title/producer/BPM/key preview text.
- Included editable cover-art source configuration in the lab JSON export.
- Added a test proving cover-art source configuration is preserved in exported JSON.

### Problems Discovered

- The cover-art registry was visible, but still static; it did not prove source config could drive an editable preview.

### Problems Fixed

- The development lab now exercises the same template/export/source state that the future production cover-art generator can consume.

### Tests Performed

- `npm test -- src/design-system/presets/cover-art-presets.test.ts src/design-system/lab-export.test.ts src/design-system/dev-access.test.ts src/design-system/themes/index.test.ts` - passed, 10 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/dev/design-system/page.tsx src/app/dev/design-system/DesignSystemLabClient.tsx src/design-system/index.ts src/design-system/lab-export.ts src/design-system/lab-export.test.ts src/design-system/presets/cover-art-presets.ts src/design-system/presets/cover-art-presets.test.ts` - passed with zero warnings.

### Remaining Concerns

- The preview is still DOM/CSS-based, not a real canvas renderer.
- Artwork image import, final image export, and browser screenshot QA remain future work.

## 2026-07-25 - Cover-Art SVG Export

### Skills Used

- `cover-art-generator`: added a deterministic generated artwork artifact from editable source configuration.
- `design-system-configurator`: kept rendering in the central cover-art preset layer and exposed it through the design-system barrel.
- `de-roche-visual-system`: used De Roche primitive colours and restrained audio-only waveform accents inside the generated SVG.

### Area Inspected

- `src/design-system/presets/cover-art-presets.ts`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `src/design-system/index.ts`
- `docs/design-system/de-roche.md`

### Changes Made

- Added `src/design-system/presets/cover-art-renderer.ts` to render editable cover-art source config into a standalone SVG string.
- Added SVG filename generation from the title and selected export preset.
- Escaped user-controlled metadata before inserting it into SVG text nodes and ARIA labels.
- Added tests for SVG dimensions, XML escaping, filename safety, and waveform suppression.
- Exported the renderer from `src/design-system/index.ts`.
- Added a `Download SVG` control to `/dev/design-system` that writes the rendered cover artifact using the current source config.

### Problems Discovered

- The editable cover preview was still only a DOM mock; no downloadable artwork artifact existed.

### Problems Fixed

- The lab can now produce a real SVG cover file from the same template/export/source state shown in the preview and JSON export.

### Tests Performed

- `npm test -- src/design-system/presets/cover-art-renderer.test.ts src/design-system/presets/cover-art-presets.test.ts src/design-system/lab-export.test.ts src/design-system/dev-access.test.ts src/design-system/themes/index.test.ts` - passed, 13 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/dev/design-system/page.tsx src/app/dev/design-system/DesignSystemLabClient.tsx src/design-system/index.ts src/design-system/lab-export.ts src/design-system/lab-export.test.ts src/design-system/presets/cover-art-presets.ts src/design-system/presets/cover-art-presets.test.ts src/design-system/presets/cover-art-renderer.ts src/design-system/presets/cover-art-renderer.test.ts` - passed with zero warnings.

### Remaining Concerns

- SVG export is the first artifact path; raster PNG/JPEG/WebP export still needs browser canvas or server image rendering.
- Artwork image import, final production workflow, and browser screenshot QA remain future work.

## 2026-07-25 - Audio Conversion Release-Readiness Pass

### Skills Used

- `performance-optimization`: reduced filesystem churn in server-side audio conversion and verified production build behavior.
- `database-and-api-architecture`: kept the conversion change scoped to existing upload/analyze API contracts.
- `qa-and-regression-testing`: reran focused audio/upload tests plus lint, typecheck, diff hygiene, and production build.

### Area Inspected

- `src/lib/audio/convert.ts`
- `next.config.ts`
- `src/app/api/tracks/[id]/analyze/route.ts`
- `src/app/api/cron/backfill-previews/route.ts`
- `node_modules/ffmpeg-static/index.js`

### Changes Made

- Reworked ffmpeg conversion helpers to stream input and output through pipes instead of writing temporary files under the OS temp directory.
- Removed runtime import of `ffmpeg-static`; the converter now tries `FFMPEG_BIN`, the known local static binary path, then `ffmpeg` on PATH.
- Kept `next.config.ts` tracing the ffmpeg-static binary explicitly for serverless deployment.
- Replaced Turbopack root discovery from `process.cwd()` with an explicit `import.meta.url`-derived project root.

### Problems Discovered

- `ffmpeg-static`'s package entry point performs dynamic path/package resolution, which lines up with Turbopack's NFT warning class.
- Removing the import and root `process.cwd()` path construction reduced but did not eliminate the Turbopack `Encountered unexpected file in NFT list` warning.

### Problems Fixed

- Audio conversion no longer writes temporary input/output files, reducing serverless I/O, cleanup risk, and concurrent request churn.
- Runtime ffmpeg resolution is now deterministic and can be overridden with `FFMPEG_BIN` without importing a dynamic package entry point.

### Tests Performed

- `npm test -- 'src/app/api/tracks/[id]/analyze/route.test.ts' src/lib/audio/preview.test.ts src/app/api/upload/complete/route.test.ts src/app/api/upload/init/route.test.ts src/app/api/upload/part/route.test.ts` - passed, 5 files and 28 tests.
- `npx eslint src/lib/audio/convert.ts next.config.ts 'src/app/api/tracks/[id]/analyze/route.ts' src/app/api/cron/backfill-previews/route.ts` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- `git diff --check` - passed.
- `npm run build` - passed; production build still reports 11 Turbopack NFT warnings tied to `next.config.ts -> src/lib/audio/convert.ts -> src/app/api/tracks/[id]/analyze/route.ts`.

### Remaining Concerns

- The production build warning is not resolved. It is currently a warning, not a failed build, but it should stay visible until a later Next/Turbopack tracing fix or a deeper route isolation refactor removes it.
- A future pass should verify ffmpeg execution in the deployed Vercel runtime after these path-resolution changes.

## 2026-07-25 - Beatstor Product Orchestrator Skill

### Skills Used

- `skill-creator`: created a new Codex-compatible orchestration skill using the official initializer and replaced the generated TODO template.
- `beatstor-product-orchestrator`: encoded the broad prompt's continuation discipline, skill routing, progress map, and completion checklist.

### Area Inspected

- Prompt attachment: full Beatstor product build prompt, especially required skills, deliverables, testing gates, and final review loop.
- `.codex/skills/*/SKILL.md`
- `.codex/skills/antigravity-workspace/SKILL.md`
- `docs/codex-execution-log.md`

### Changes Made

- Added `.codex/skills/beatstor-product-orchestrator/SKILL.md`.
- Added `.codex/skills/beatstor-product-orchestrator/references/prompt-acceptance-map.md` to preserve the full prompt acceptance checklist.
- Added `.codex/skills/beatstor-product-orchestrator/references/current-progress-map.md` to summarize prior implementation lanes and highest-value open gaps.
- Linked `beatstor-product-orchestrator` from `antigravity-workspace` for full-prompt, active-goal, completion-audit, and cross-conversation continuation work.

### Problems Discovered

- The workspace already had many domain skills, but no single prompt-level skill for choosing the next continuation lane or auditing completion against the full Beatstor prompt.
- The official `quick_validate.py` still cannot run because the active Python environment does not have `yaml` installed.

### Problems Fixed

- Future broad requests now have a clear route through one orchestration skill instead of depending on implicit conversation memory.
- The full prompt's 28 deliverables, browser/testing gates, and final review loop are available as a local skill reference.
- The execution-log history is condensed into a progress map for faster future context loading.

### Tests Performed

- `python3 /Users/philipmadu/.codex/skills/.system/skill-creator/scripts/init_skill.py beatstor-product-orchestrator --path .codex/skills --resources references ...` - passed with escalated filesystem approval.
- `python3 /Users/philipmadu/.codex/skills/.system/skill-creator/scripts/quick_validate.py .codex/skills/beatstor-product-orchestrator` - failed before validation because `yaml` is missing.
- Manual Node structural validation - passed: frontmatter present, metadata present, referenced files exist, and no TODO markers remain.

### Remaining Concerns

- Official skill validation still needs `PyYAML` or the bundled validator environment to be available.
- The broad product goal remains active; the new orchestrator improves continuity but does not complete the remaining product implementation and browser-verification gaps.

## 2026-07-25 - Player Keyboard Seek Accessibility And Dev Root Fix

### Skills Used

- `beatstor-product-orchestrator`: selected accessibility/browser verification from the current prompt progress map.
- `accessibility-and-keyboard-navigation`: improved keyboard operation, focus visibility, slider semantics, and button labels for player seek controls.
- `qa-and-regression-testing`: ran focused unit tests, lint, typecheck, production build, and a mobile-width browser smoke.

### Area Inspected

- `.codex/skills/beatstor-product-orchestrator/SKILL.md`
- `.codex/skills/beatstor-product-orchestrator/references/current-progress-map.md`
- `src/components/player/PlayerBar.tsx`
- `src/components/player/MiniWaveform.tsx`
- `src/lib/audio/seek-accessibility.ts`
- `next.config.ts`

### Changes Made

- Added `src/lib/audio/seek-accessibility.ts` with shared keyboard seek behavior for ArrowLeft, ArrowRight, PageUp, PageDown, Home, and End.
- Added `src/lib/audio/seek-accessibility.test.ts`.
- Made active `MiniWaveform` surfaces focusable sliders with keyboard seek support, min/max/value text, track-specific labels, and visible focus rings.
- Added keyboard seek handling and richer `aria-valuetext` to the expanded Now Playing scrubber.
- Added missing accessible names/pressed states for expanded Now Playing shuffle, previous, next, repeat, mute, and volume controls.
- Normalized `next.config.ts`'s Turbopack root path to remove the trailing slash; this fixed dev-server resolution of Tailwind from `/Users/philipmadu` caused by a stray home-directory package lock.

### Problems Discovered

- The player exposed visual/click seek affordances, but the active mini waveform and expanded scrubber were not fully keyboard-operable.
- `npm run dev` could compile from the wrong parent root and fail resolving `tailwindcss` from `/Users/philipmadu` when the home directory contained a stray package file.

### Problems Fixed

- Keyboard users can now focus the active waveform/scrubber and seek with standard slider keys.
- The public store dev smoke now reaches `/store` successfully at a mobile viewport after the Turbopack root normalization.

### Tests Performed

- `npm test -- src/lib/audio/seek-accessibility.test.ts src/lib/audio/visual-peaks.test.ts src/hooks/usePlayer.test.ts` - passed, 3 files and 10 tests.
- `npx eslint next.config.ts src/lib/audio/seek-accessibility.ts src/lib/audio/seek-accessibility.test.ts src/components/player/MiniWaveform.tsx src/components/player/PlayerBar.tsx` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- `git diff --check` - passed.
- Headless Chromium at `390x844` against `http://localhost:3025/store` - passed for render, play button visibility, Now Playing visibility, seek slider visibility, seek slider focusability, keyboard key presses, and zero horizontal overflow.
- `npm run build` - passed.

### Remaining Concerns

- Browser console still reports local R2 preview CORS failures when attempting preview playback from `localhost`; no page exceptions were captured.
- Local dev still reports CSP `script-src eval` violations from Next/Turbopack development tooling.
- The production build still reports Turbopack NFT warnings tied to `next.config.ts -> src/lib/audio/convert.ts -> src/app/api/tracks/[id]/analyze/route.ts`.

## 2026-07-25 - Exclusive License Availability Hardening

### Skills Used

- `beatstor-product-orchestrator`: selected commerce hardening from the current progress map.
- `marketplace-and-licensing`: aligned cart and checkout behavior with exclusive availability and deliverable requirements.
- `database-and-api-architecture`: kept sensitive availability enforcement server-side while exposing only safe public metadata.
- `qa-and-regression-testing`: added helper and route regression coverage, then ran focused checks and production build.

### Area Inspected

- `src/hooks/useCart.ts`
- `src/app/api/store/checkout/route.ts`
- `src/app/api/store/checkout/track-route.test.ts`
- `src/app/api/store/route.ts`
- `src/app/store/page.tsx`
- `src/app/store/[id]/page.tsx`
- `src/components/store/types.ts`

### Changes Made

- Added `src/lib/store/license-availability.ts` to centralize licensing availability rules.
- Added `src/lib/store/license-availability.test.ts`.
- Checkout now rejects exclusive or stems-included licenses when the track has neither a WAV master nor ready stems.
- Cart add actions now return success/failure, reject unavailable/sold-out licenses before persisting them, and avoid showing false "Added" success toasts.
- Store and product pages now honor the cart action result before opening/success messaging.
- Public store featured playlist/project track summaries now include safe `has_wav`, `stems_status`, and `exclusive_sold` metadata so UI/cart availability checks do not need private `wav_url` exposure.

### Problems Discovered

- The server checkout path still allowed missing exclusive deliverables and deferred the issue to webhook/sales follow-up, which contradicted the product spec's stricter checkout rule.
- The cart store could reject nothing locally, so stale exclusive-sold or unfulfillable trackout/exclusive items could remain in persisted client cart state until checkout.
- A broad lint run on `src/app/api/store/route.ts` and `src/app/store/[id]/page.tsx` still surfaces pre-existing `any`/image warnings unrelated to this change.

### Problems Fixed

- Buyers can no longer start Stripe checkout for exclusive or stems-included licenses that cannot be fulfilled with WAV/stems.
- Client cart feedback now matches whether the item was actually added.
- Public catalogue summaries expose a safe WAV-availability boolean instead of leaking private master URLs.

### Tests Performed

- `npm test -- src/lib/store/license-availability.test.ts src/app/api/store/checkout/track-route.test.ts` - passed, 2 files and 12 tests.
- `npx eslint src/lib/store/license-availability.ts src/lib/store/license-availability.test.ts src/hooks/useCart.ts src/app/api/store/checkout/route.ts src/app/api/store/checkout/track-route.test.ts src/components/store/types.ts` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- `git diff --check` - passed.
- `npm run build` - passed.

### Remaining Concerns

- Full-file lint for legacy `src/app/api/store/route.ts` and `src/app/store/[id]/page.tsx` still fails on older `any` usage and existing `<img>` warnings; this pass avoided a broad unrelated cleanup.
- The production build still reports the known Turbopack NFT warnings tied to `next.config.ts -> src/lib/audio/convert.ts -> src/app/api/tracks/[id]/analyze/route.ts`.
- Browser checkout with real Stripe credentials was not run; route tests cover the server rejection behavior.

## 2026-07-25 - Cover-Art Raster Export

### Skills Used

- `cover-art-generator`: added selected-format PNG/JPEG/WebP export from the existing SVG artwork source.
- `design-system-configurator`: kept raster export helpers in the central cover-art preset layer and exposed them through the design-system barrel.

### Area Inspected

- `src/design-system/presets/cover-art-renderer.ts`
- `src/design-system/presets/cover-art-presets.ts`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `docs/design-system/de-roche.md`

### Changes Made

- Added `src/design-system/presets/cover-art-raster.ts` with browser-only SVG-to-canvas rasterization and testable raster filename generation.
- Added `src/design-system/presets/cover-art-raster.test.ts` for PNG, JPG, and WebP filename behavior.
- Exported the raster helpers through `src/design-system/index.ts`.
- Added a `Download PNG/JPEG/WEBP` control to `/dev/design-system` based on the selected export preset mime type.
- Added export status handling for rendering and failed rasterization.
- Added selected raster filename details to the cover-art source config panel.

### Problems Discovered

- SVG download existed, but export presets that named PNG/JPEG/WebP mime types were not yet actionable in the lab.

### Problems Fixed

- The lab can now generate a raster artifact at the selected export preset dimensions and mime type from the same preserved cover-art source state.

### Tests Performed

- `npm test -- src/design-system/presets/cover-art-raster.test.ts src/design-system/presets/cover-art-renderer.test.ts src/design-system/presets/cover-art-presets.test.ts src/design-system/lab-export.test.ts src/design-system/dev-access.test.ts src/design-system/themes/index.test.ts` - passed, 14 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/dev/design-system/page.tsx src/app/dev/design-system/DesignSystemLabClient.tsx src/design-system/index.ts src/design-system/lab-export.ts src/design-system/lab-export.test.ts src/design-system/presets/cover-art-presets.ts src/design-system/presets/cover-art-presets.test.ts src/design-system/presets/cover-art-renderer.ts src/design-system/presets/cover-art-renderer.test.ts src/design-system/presets/cover-art-raster.ts src/design-system/presets/cover-art-raster.test.ts` - passed with zero warnings.

### Remaining Concerns

- Browser click verification has not been run yet for the raster download button.
- Artwork image import and production cover-art workflow integration remain future work.

## 2026-07-25 - Cover-Art Local Image Import

### Skills Used

- `cover-art-generator`: added local artwork import to the beginner cover flow while preserving editable source configuration.
- `design-system-configurator`: extended the central cover-art source config and renderer instead of keeping imported image state only in the component.

### Area Inspected

- `src/design-system/presets/cover-art-presets.ts`
- `src/design-system/presets/cover-art-renderer.ts`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `docs/design-system/de-roche.md`

### Changes Made

- Added `CoverArtArtworkSource` metadata with local upload name, mime type, size, and optional data URL.
- Extended `CoverArtSourceConfig` and `createCoverArtSourceConfig` to preserve imported artwork source state.
- Updated the SVG renderer to embed imported artwork data URLs according to each template's image role.
- Added dev-lab image import and clear controls.
- Updated the live cover preview to display imported artwork in background, panel, contact strip, or masked-subject placements.
- Added imported artwork details to the source config panel and exported JSON.

### Problems Discovered

- The cover-art export path could generate abstract artwork, but could not yet ingest producer-supplied cover imagery.

### Problems Fixed

- The development lab now carries local imported artwork through preview, SVG export, raster export, and JSON source configuration.

### Tests Performed

- `npm test -- src/design-system/presets/cover-art-raster.test.ts src/design-system/presets/cover-art-renderer.test.ts src/design-system/presets/cover-art-presets.test.ts src/design-system/lab-export.test.ts src/design-system/dev-access.test.ts src/design-system/themes/index.test.ts` - passed, 16 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/dev/design-system/page.tsx src/app/dev/design-system/DesignSystemLabClient.tsx src/design-system/index.ts src/design-system/lab-export.ts src/design-system/lab-export.test.ts src/design-system/presets/cover-art-presets.ts src/design-system/presets/cover-art-presets.test.ts src/design-system/presets/cover-art-renderer.ts src/design-system/presets/cover-art-renderer.test.ts src/design-system/presets/cover-art-raster.ts src/design-system/presets/cover-art-raster.test.ts` - passed with zero warnings.

### Remaining Concerns

- Imported artwork is local browser state only; persisted production upload/storage integration is not implemented yet.
- Browser click verification and visual QA with real covers remain future work.

## 2026-07-25 - Cover-Art Dev-Lab Browser QA

### Skills Used

- `qa-and-regression-testing`: ran browser verification for the interactive cover-art import and download workflow.
- `cover-art-generator`: verified local artwork import, editable metadata, template switching, SVG export, and selected-format raster export.

### Area Inspected

- `/dev/design-system`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `src/design-system/presets/cover-art-renderer.ts`
- `src/design-system/presets/cover-art-raster.ts`

### Changes Made

- No production code changes in this pass.
- Recorded browser QA evidence for the development cover-art generator flow.

### Problems Discovered

- Initial Playwright selectors were ambiguous because the lab intentionally repeats values in controls, preview text, and JSON export.
- The restricted sandbox cannot launch the Next dev server or Chromium without elevated local app/browser permissions.

### Problems Fixed

- Browser smoke selectors now target exact button/text labels for the cover-art workflow.

### Tests Performed

- Started `PORT=3042 npm run dev` with elevated local-server permission.
- Headless Chromium smoke against `http://localhost:3042/dev/design-system` verified route render, template selection, Beat Store Card export selection, title/producer/BPM/key edits, local PNG import, SVG download filename, WebP raster download filename, mobile viewport title visibility, no horizontal overflow, and zero page/console errors.

### Remaining Concerns

- The smoke used an in-memory test PNG, not a real uploaded producer cover.
- Persisted production upload/storage integration is still future work.

## 2026-07-25 - Cover-Art Import Validation

### Skills Used

- `cover-art-generator`: hardened the local artwork import path before production storage work.
- `qa-and-regression-testing`: added focused import validation coverage and reran the design-system verification gate.

### Area Inspected

- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `src/design-system/presets/cover-art-presets.ts`
- `src/design-system/presets/cover-art-renderer.ts`
- `docs/design-system/de-roche.md`

### Changes Made

- Added `src/design-system/presets/cover-art-import.ts` for reusable local artwork import limits, validation, messages, and FileReader conversion.
- Added `src/design-system/presets/cover-art-import.test.ts` for supported mime types, unsupported files, size limits, and failure messages.
- Updated `/dev/design-system` to accept only JPG, PNG, and WebP artwork under 8 MB.
- Replaced direct component `FileReader` plumbing with `readCoverArtFile`.
- Added specific user-facing import failure messages for unsupported type, too-large file, and read failure.
- Exported the import helpers through `src/design-system/index.ts`.

### Problems Discovered

- The dev-lab image import accepted any `image/*` file and had only a generic failed state.

### Problems Fixed

- Cover-art imports now have a clear typed contract before the flow is moved toward persisted production upload/storage.

### Tests Performed

- `npm test -- src/design-system/presets/cover-art-import.test.ts src/design-system/presets/cover-art-raster.test.ts src/design-system/presets/cover-art-renderer.test.ts src/design-system/presets/cover-art-presets.test.ts src/design-system/lab-export.test.ts src/design-system/dev-access.test.ts src/design-system/themes/index.test.ts` - passed, 20 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/dev/design-system/page.tsx src/app/dev/design-system/DesignSystemLabClient.tsx src/design-system/index.ts src/design-system/lab-export.ts src/design-system/lab-export.test.ts src/design-system/presets/cover-art-import.ts src/design-system/presets/cover-art-import.test.ts src/design-system/presets/cover-art-presets.ts src/design-system/presets/cover-art-presets.test.ts src/design-system/presets/cover-art-renderer.ts src/design-system/presets/cover-art-renderer.test.ts src/design-system/presets/cover-art-raster.ts src/design-system/presets/cover-art-raster.test.ts` - passed with zero warnings.

### Remaining Concerns

- Import validation is still client-side only in the development lab; production upload must repeat these checks server-side.
- Browser QA for the rejected-file states has not been run yet.

## 2026-07-25 - Cover-Art Rejected Import Browser QA

### Skills Used

- `qa-and-regression-testing`: verified rejected local artwork import states in the browser.
- `cover-art-generator`: checked the beginner image import flow rejects unsupported and oversized files without preserving bad source state.

### Area Inspected

- `/dev/design-system`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `src/design-system/presets/cover-art-import.ts`

### Changes Made

- No production code changes in this pass.
- Recorded browser QA evidence for rejected cover-art import states.

### Problems Discovered

- None in the app flow. The rejected-file states behaved as designed.

### Problems Fixed

- None required.

### Tests Performed

- Started `PORT=3042 npm run dev` with elevated local-server permission.
- Headless Chromium smoke against `http://localhost:3042/dev/design-system` verified unsupported `image/gif` shows `Use JPG, PNG, or WebP artwork.`, oversized PNG shows `Keep artwork under 8 MB.`, invalid files are not preserved as artwork source state, a later valid PNG import clears the stale error, mobile viewport has no horizontal overflow, and no page/console errors were captured.

### Remaining Concerns

- Import validation is still client-side only in the development lab; production upload must repeat these checks server-side.
- The smoke used synthetic file buffers rather than real producer artwork.

## 2026-07-25 - Server Cover Image Upload Validation

### Skills Used

- `cover-art-generator`: aligned the generator import contract with the existing production cover upload route.
- `upload-and-file-management`: added server-side image validation for cover upload MIME, size, and storage extension.
- `database-and-api-architecture`: kept the authenticated upload API's trusted file validation server-side.

### Area Inspected

- `src/app/api/upload/image/route.ts`
- `src/design-system/presets/cover-art-import.ts`
- `src/lib/upload/image-validation.ts`
- `src/components/tracks/TrackListingEditor.tsx`
- `src/app/(dashboard)/store-editor/page.tsx`

### Changes Made

- Added `src/lib/upload/image-validation.ts` as the canonical JPG/PNG/WebP under-8-MB cover image validation contract.
- Added `src/lib/upload/image-validation.test.ts`.
- Updated `src/design-system/presets/cover-art-import.ts` to reuse the shared upload validation contract.
- Updated `/api/upload/image` to reject GIF/AVIF and oversized files with the same producer-facing messages used in the cover-art dev lab.
- Added `src/app/api/upload/image/route.test.ts` for auth gating, unsupported image rejection, oversized image rejection, and valid WebP storage upload.

### Problems Discovered

- `/api/upload/image` still allowed GIF and AVIF while the cover-art generator contract only allowed JPG, PNG, and WebP.
- The dev-lab import validator and production upload route had separate validation definitions that could drift.

### Problems Fixed

- Cover image upload validation is now shared by the dev-lab cover-art import path and the authenticated server upload route.
- Invalid images are rejected before storage upload work begins.

### Tests Performed

- `npm test -- src/lib/upload/image-validation.test.ts src/design-system/presets/cover-art-import.test.ts src/app/api/upload/image/route.test.ts src/design-system/presets/cover-art-raster.test.ts src/design-system/presets/cover-art-renderer.test.ts src/design-system/presets/cover-art-presets.test.ts` - passed, 21 tests.
- `npx tsc --noEmit` - passed.
- Initial focused ESLint caught one unsafe `catch (error: any)` in `src/app/api/upload/image/route.ts`; fixed in this pass.
- `npm test -- src/lib/upload/image-validation.test.ts src/design-system/presets/cover-art-import.test.ts src/app/api/upload/image/route.test.ts` - passed, 12 tests.
- `npx eslint src/app/api/upload/image/route.ts src/app/api/upload/image/route.test.ts src/lib/upload/image-validation.ts src/lib/upload/image-validation.test.ts src/design-system/presets/cover-art-import.ts src/design-system/presets/cover-art-import.test.ts src/app/dev/design-system/DesignSystemLabClient.tsx` - passed with zero warnings.
- `npx tsc --noEmit` - passed after the lint cleanup.

### Remaining Concerns

- Production cover-generator save/persist workflow still needs to connect generated raster/SVG output to `/api/upload/image`.
- Existing upload callers still rely on route errors for validation feedback; richer preflight UI validation can be added later.

## 2026-07-25 - Cover Upload Caller Preflight

### Skills Used

- `upload-and-file-management`: aligned dashboard cover upload callers with the shared JPG/PNG/WebP under-8-MB validation rule.
- `cover-art-generator`: kept production cover upload UX consistent with the cover-art generator import contract.

### Area Inspected

- `src/lib/upload/image-upload-client.ts`
- `src/app/(dashboard)/library/[id]/page.tsx`
- `src/app/(dashboard)/projects/[id]/page.tsx`
- `src/app/(dashboard)/playlists/[id]/page.tsx`
- `src/app/(dashboard)/store-editor/page.tsx`
- `src/components/tracks/TrackListingEditor.tsx`
- `src/components/projects/ProjectDetailHeader.tsx`
- `src/components/projects/ProjectOptionsMenu.tsx`
- `src/components/playlists/PlaylistOptionsMenu.tsx`

### Changes Made

- Added `src/lib/upload/image-upload-client.ts` for shared browser preflight and `/api/upload/image` upload handling.
- Added `src/lib/upload/image-upload-client.test.ts` for preflight messages.
- Updated track, project, playlist, store-editor hero, and options-menu cover upload callers to use `uploadImageFile`.
- Tightened cover upload file inputs from `image/*` to `image/jpeg,image/png,image/webp`.
- Left the profile page's separate local data-URL preview flow unchanged because it does not call `/api/upload/image`.

### Problems Discovered

- Production cover upload callers still posted files directly to `/api/upload/image`, so users only saw validation errors after the request hit the server.
- Cover upload inputs still advertised broad `image/*` selection even though the server now accepts only JPG, PNG, and WebP.

### Problems Fixed

- Dashboard cover upload callers now fail fast on invalid type/size and only patch `cover_url` after receiving a confirmed uploaded URL.
- The visible file picker constraints now match server validation for cover upload flows.

### Tests Performed

- `npm test -- src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.test.ts src/design-system/presets/cover-art-import.test.ts` - passed, 15 tests.
- `npx tsc --noEmit` - passed.
- Initial focused ESLint over helper/route/menu/editor files surfaced pre-existing `TrackListingEditor` lint debt and one small `PlaylistOptionsMenu` warning.
- Cleaned the `PlaylistOptionsMenu` unused import and no-unused-expression warning.
- `npx eslint src/lib/upload/image-upload-client.ts src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.ts src/app/api/upload/image/route.test.ts src/components/projects/ProjectOptionsMenu.tsx src/components/playlists/PlaylistOptionsMenu.tsx` - passed with zero warnings.
- Reran `npm test -- src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.test.ts src/design-system/presets/cover-art-import.test.ts` - passed, 15 tests.
- Reran `npx tsc --noEmit` - passed.
- Wider lint sample over touched dashboard pages still fails on pre-existing `store-editor` and `TrackListingEditor` lint debt, including legacy `any` usage, raw `<img>` warnings, `<a>` route-link warnings, unescaped apostrophes, and a React compiler set-state-in-effect warning.

### Remaining Concerns

- The profile hero data-URL preview still accepts `image/*`; it is a separate profile field flow and should get its own validation/storage decision.
- Full-file lint for large dashboard pages may still include pre-existing debt outside the edited cover upload paths.

## 2026-07-25 - Generated Cover Upload Bridge

### Skills Used

- `cover-art-generator`: connected generated cover artifacts to the existing cover upload path.
- `upload-and-file-management`: reused the authenticated `/api/upload/image` route and shared client validation helper.

### Area Inspected

- `src/design-system/presets/cover-art-raster.ts`
- `src/lib/upload/image-upload-client.ts`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `docs/design-system/de-roche.md`

### Changes Made

- Added `src/lib/upload/generated-cover-upload.ts` to rasterize a generated SVG cover, wrap it as a typed `File`, and upload it through `uploadImageFile`.
- Added `src/lib/upload/generated-cover-upload.test.ts` for typed generated cover file creation.
- Added an explicit `Upload generated` control to `/dev/design-system`.
- Added uploaded generated-cover URL display in the cover-art source panel.
- Updated De Roche design-system notes to show generated cover upload as part of the dev-lab pipeline.

### Problems Discovered

- Generated covers could be downloaded locally but were not connected to the authenticated image upload route used by real cover fields.

### Problems Fixed

- The dev-lab cover generator can now upload the selected generated raster artifact through the same server-side validation/storage route used by dashboard cover uploads.

### Tests Performed

- `npm test -- src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.test.ts src/design-system/presets/cover-art-raster.test.ts src/design-system/presets/cover-art-import.test.ts` - passed, 17 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/lib/upload/generated-cover-upload.ts src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.ts src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.ts src/lib/upload/image-validation.test.ts src/app/dev/design-system/DesignSystemLabClient.tsx` - passed with zero warnings.

### Remaining Concerns

- Uploading generated covers still stops at returning a URL in the development lab; production UI still needs target selection and PATCH/save behavior for track/project/playlist/profile fields.
- Browser QA for the upload-generated button requires an authenticated local session and storage configuration.

## 2026-07-25 - Generated Cover Attachment Helper

### Skills Used

- `cover-art-generator`: continued the generated cover pipeline from preview/export/upload into attachment.
- `upload-and-file-management`: kept generated artwork flowing through existing URL fields instead of adding a separate storage path.

### Area Inspected

- `src/app/api/tracks/[id]/route.ts`
- `src/app/api/projects/[id]/route.ts`
- `src/app/api/playlists/[id]/route.ts`
- `src/app/api/profile/route.ts`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`

### Changes Made

- Added `src/lib/upload/cover-attachment.ts` for attaching an uploaded generated cover URL to tracks, projects, playlists, or the profile hero.
- Added `src/lib/upload/cover-attachment.test.ts` for endpoint selection, encoded target IDs, missing-input guards, profile hero saves, and API error propagation.
- Added dev-lab controls to choose a target kind, enter a target ID where needed, and attach the latest uploaded generated cover URL.
- Updated the De Roche design-system notes to include the dev attachment path and keep production target pickers listed as follow-up work.

### Problems Fixed

- Generated cover uploads now have a narrow typed path from uploaded URL to the existing cover fields used by product records.

### Tests Performed

- `npm test -- src/lib/upload/cover-attachment.test.ts src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.test.ts` - passed, 17 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/lib/upload/cover-attachment.ts src/lib/upload/cover-attachment.test.ts src/lib/upload/generated-cover-upload.ts src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.ts src/lib/upload/image-upload-client.test.ts src/app/dev/design-system/DesignSystemLabClient.tsx` - passed with zero warnings.

### Remaining Concerns

- The dev-lab attachment control still uses manual IDs; production UX should use real authenticated pickers for tracks, projects, playlists, and profile fields.
- Browser QA for attachment requires an authenticated local session and fixture records.

## 2026-07-25 - Generated Cover Attachment Picker

### Skills Used

- `beatstor-product-orchestrator`: continued the logged generated-cover lane and narrowed the next gap.
- `cover-art-generator`: kept the picker tied to generated cover source/export/upload state.
- `upload-and-file-management`: reused existing authenticated list routes and cover URL mutation paths.

### Area Inspected

- `CLAUDE.md`
- `.codex/skills/beatstor-product-orchestrator/references/current-progress-map.md`
- `src/app/api/tracks/route.ts`
- `src/app/api/projects/route.ts`
- `src/app/api/playlists/route.ts`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`

### Changes Made

- Added `src/lib/upload/cover-attach-options.ts` to fetch and normalize attach targets from `/api/tracks`, `/api/projects`, and `/api/playlists`.
- Added `src/lib/upload/cover-attach-options.test.ts` for track/project/playlist response envelopes, profile no-fetch behavior, bounded fetch URLs, and API error propagation.
- Replaced the dev-lab manual-only target entry with authenticated record pickers, automatic first-option selection, loading/empty/error states, and a manual ID fallback for empty dev data.
- Updated the De Roche design-system note so the remaining work points to promotion into production UX, not basic picker wiring.

### Problems Fixed

- Generated cover attachment no longer requires the producer to know or paste record IDs when authenticated records are available.

### Tests Performed

- `npm test -- src/lib/upload/cover-attach-options.test.ts src/lib/upload/cover-attachment.test.ts src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.test.ts` - passed, 22 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/lib/upload/cover-attach-options.ts src/lib/upload/cover-attach-options.test.ts src/lib/upload/cover-attachment.ts src/lib/upload/cover-attachment.test.ts src/lib/upload/generated-cover-upload.ts src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.ts src/lib/upload/image-upload-client.test.ts src/app/dev/design-system/DesignSystemLabClient.tsx` - passed with zero warnings.

### Remaining Concerns

- The attachment picker still lives in `/dev/design-system`; production cover-generation UX needs a durable dashboard entry point.
- Browser QA for attachment requires an authenticated local session and fixture records.

## 2026-07-25 - Dashboard Cover Art Studio Preview

### Skills Used

- `beatstor-product-orchestrator`: continued from the generated-cover picker gap and made the workflow reachable from the dashboard.
- `cover-art-generator`: kept the existing template/export/upload/attach pipeline intact while adding producer-facing surface copy.
- `upload-and-file-management`: preserved the existing image upload and cover URL attachment helpers.
- `qa-and-regression-testing`: ran focused tests, typecheck, lint, and browser preview checks.

### Area Inspected

- `src/app/dev/design-system/page.tsx`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `src/app/(dashboard)/layout.tsx`
- `src/components/nav/TopBar.tsx`
- `src/components/nav/Sidebar.tsx`

### Changes Made

- Added `/cover-art` as an authenticated dashboard route at `src/app/(dashboard)/cover-art/page.tsx`.
- Reused `DesignSystemLabClient` with a new `surface` prop so `/dev/design-system` keeps lab copy while `/cover-art` shows producer-facing Cover Art Studio copy.
- Added Cover Art to the Store hub in `TopBar` and the legacy sidebar navigation.
- Removed a React compiler lint issue in `TopBar` by avoiding synchronous state work in the initial notification effect; mobile drawer links already close themselves on navigation.
- Updated `docs/design-system/de-roche.md` with the dashboard route and the next extraction step.

### Problems Fixed

- The generated-cover workflow is no longer only reachable through the development route; it now has a producer dashboard entry point.
- The dashboard route no longer displays the dev-only lab warning.

### Tests Performed

- `npm test -- src/lib/upload/cover-attach-options.test.ts src/lib/upload/cover-attachment.test.ts src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.test.ts` - passed, 22 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint 'src/app/(dashboard)/cover-art/page.tsx' src/components/nav/TopBar.tsx src/lib/upload/cover-attach-options.ts src/lib/upload/cover-attach-options.test.ts src/lib/upload/cover-attachment.ts src/lib/upload/cover-attachment.test.ts src/app/dev/design-system/DesignSystemLabClient.tsx` - passed with zero warnings.
- `npx eslint src/components/nav/Sidebar.tsx` - passed with three pre-existing `<img>` warnings.
- Browser preview opened at `http://localhost:3042/cover-art`.
- Playwright desktop 1440x1000 and mobile 390x844 preview checks passed for `/cover-art`: producer-facing copy present, dev-only copy absent, no horizontal overflow.

### Remaining Concerns

- Browser preview was run without an authenticated local session, so dashboard API calls for notifications/attach target data emitted expected 401 resource errors.
- `DesignSystemLabClient` is still physically located under `src/app/dev/design-system`; it should be extracted into a shared dashboard component module.
- Sidebar still has legacy raw `<img>` lint warnings unrelated to this route.

## 2026-07-25 - Cover Art Studio Component Extraction

### Skills Used

- `beatstor-product-orchestrator`: continued the logged productionization gap for the cover-art workflow.
- `cover-art-generator`: preserved the existing cover template/export/upload/attach behavior while moving the implementation to a reusable module.
- `qa-and-regression-testing`: will rerun focused tests, typecheck, lint, and preview checks after the move.

### Area Inspected

- `src/app/dev/design-system/page.tsx`
- `src/app/(dashboard)/cover-art/page.tsx`
- `src/components/cover-art/CoverArtStudioClient.tsx`
- `docs/design-system/de-roche.md`

### Changes Made

- Moved the shared client implementation from `src/app/dev/design-system/DesignSystemLabClient.tsx` to `src/components/cover-art/CoverArtStudioClient.tsx`.
- Renamed the exported component to `CoverArtStudioClient`.
- Updated `/dev/design-system` and `/cover-art` pages to import from the shared component path.
- Updated current De Roche documentation to reflect the shared component location and the narrower remaining UX gap.
- Cleaned small public store product route typing issues discovered by the full TypeScript pass without changing the JSON response shape.

### Problems Fixed

- The dashboard `/cover-art` route no longer imports implementation code from a dev-only app route folder.
- Full TypeScript verification no longer fails on the public store product route's optional license fields or Supabase row casts.

### Tests Performed

- `npm test -- src/lib/upload/cover-attach-options.test.ts src/lib/upload/cover-attachment.test.ts src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.test.ts` - passed, 22 tests.
- `npx tsc --noEmit` - passed after type-only cleanup in `src/app/api/store/[id]/route.ts`.
- `npx eslint 'src/app/(dashboard)/cover-art/page.tsx' src/app/dev/design-system/page.tsx src/components/cover-art/CoverArtStudioClient.tsx src/components/nav/TopBar.tsx 'src/app/api/store/[id]/route.ts' src/lib/upload/cover-attach-options.ts src/lib/upload/cover-attach-options.test.ts src/lib/upload/cover-attachment.ts src/lib/upload/cover-attachment.test.ts` - passed with zero warnings.
- Playwright smoke against `http://localhost:3042/cover-art` and `http://localhost:3042/dev/design-system` - passed: expected copy matched, no horizontal overflow.

### Remaining Concerns

- `/cover-art` still includes broad design-system controls; the next product pass should tighten it into a beginner-first cover generator while preserving advanced controls.
- Browser attachment QA still needs an authenticated local session and fixture records.

## 2026-07-25 - Cover Art Studio Phase 1 Editor Shell

### Skills Used

- `beatstor-product-orchestrator`: kept the original Beatstor product prompt active while applying the new Cover Art Studio redesign prompt as the current end goal.
- `cover-art-generator`: replaced the settings-style cover screen with an editable document/layer workflow.
- `qa-and-regression-testing`: verified the new editor model, TypeScript, lint, and browser rendering.

### Area Inspected

- `/Users/philipmadu/.codex/attachments/0c50b269-29df-4ded-a4aa-5c451f82ff7a/pasted-text.txt`
- `src/components/cover-art/CoverArtStudioClient.tsx`
- `src/components/cover-art/cover-art-document.ts`
- `src/lib/upload/cover-attach-options.ts`
- `src/design-system/presets/cover-art-presets.ts`

### Changes Made

- Added `src/components/cover-art/cover-art-document.ts` with a serializable artwork document model, typed layer union, original visual directions, layer ordering helper, and SVG renderer.
- Added `src/components/cover-art/cover-art-document.test.ts` for document creation, z-order movement, and SVG artifact output.
- Replaced the old long `/cover-art` configuration UI with a professional editor shell: top command bar, tool rail, contextual panel, central artboard, right inspector, and bottom audio strip.
- Added source selection for tracks/projects/playlists/empty design using existing authenticated list routes.
- Added four distinct visual directions: Brutalist Archive, De Roche Mineral, Industrial Editorial, and Spectral Night.
- Added editable layers for background, image, title, artist name, metadata, waveform, and texture.
- Added layer selection, multi-select, pointer movement, keyboard nudging, double-click text editing, duplicate/delete, lock/visibility, and z-order controls.
- Added typography, waveform, and palette panels that mutate selected editable layers without regeneration.
- Preserved SVG/raster export, generated-cover upload, and attach-to-record flow from the previous implementation.
- Fixed a direct-manipulation bug discovered in browser QA where the full-canvas texture overlay intercepted clicks meant for text layers.
- Made the initial document deterministic and rounded waveform style values to avoid hydration mismatch warnings.
- Updated `docs/design-system/de-roche.md` to describe the Phase 1 editor workflow and remaining editor gaps.

### Problems Fixed

- `/cover-art` no longer resembles a theme/token documentation page.
- The canvas is visible above the fold and the main title layer can be selected/edited without regenerating artwork.
- Full-canvas texture layers no longer block selecting underlying editable layers on the artboard.
- Initial render no longer emits the cover-art hydration mismatch observed during Playwright QA.

### Tests Performed

- `npm test -- src/components/cover-art/cover-art-document.test.ts src/lib/upload/cover-attach-options.test.ts src/lib/upload/cover-attachment.test.ts src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.test.ts` - passed, 25 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/components/cover-art/CoverArtStudioClient.tsx src/components/cover-art/cover-art-document.ts src/components/cover-art/cover-art-document.test.ts 'src/app/(dashboard)/cover-art/page.tsx' src/app/dev/design-system/page.tsx src/lib/upload/cover-attach-options.ts src/lib/upload/cover-attachment.ts` - passed with zero warnings.
- Playwright smoke against `http://localhost:3042/cover-art` at 1440x1000 and 390x844 - passed: editor shell present, old configuration copy absent, no horizontal overflow.

### Remaining Concerns

- The first editor shell uses DOM/SVG direct manipulation and numeric inspector fields; true resize handles, rotate handles, pan, fit-to-screen, and full-screen canvas mode remain open.
- Autosave is currently local UI status only; persisted save/reopen requires a storage model/API or local draft persistence decision.
- Template save/import/export, preview gallery contexts, mobile bottom-sheet workflow, and advanced waveform/audio analysis controls are still Phase 2/3 work.
- Headless browser checks still emit expected unauthenticated 401s for dashboard API calls; full attachment QA needs an authenticated local session and fixture records.

## 2026-07-25 - Cover Art DAW Waveform Layer

### Skills Used

- `cover-art-generator`: advanced the waveform artwork layer from decorative bars toward editable audio-reactive cover design.
- `cover-waveform-player`: reused existing real peaks sidecar conventions and kept fallback states labeled rather than pretending preview data is real.
- `audio-player-engineering`: preserved the existing audio engine boundary; the cover editor observes track analysis data and does not create a competing player engine.
- `qa-and-regression-testing`: ran focused model/upload tests, typecheck, lint, and browser preview checks.

### Area Inspected

- `src/lib/audio/visual-peaks.ts`
- `src/hooks/useVisualPeaks.ts`
- `src/app/api/tracks/route.ts`
- `src/components/cover-art/CoverArtStudioClient.tsx`
- `src/components/cover-art/cover-art-document.ts`
- `src/lib/upload/cover-attach-options.ts`

### Changes Made

- Added `peaks_url` to the bounded authenticated track list select used by the cover source picker.
- Extended `CoverAttachOption` with BPM, key, duration, and peak sidecar URL metadata.
- Added DAW waveform utilities to the artwork document model: preview peak generation, beat-grid bar creation, and waveform layer peak updates.
- Extended waveform layers with `peaks`, `peakSource`, `bpm`, and `durationSeconds` so the artwork can correspond to selected beat analysis data.
- Wired `/cover-art` to `useVisualPeaks`; selected tracks now feed real/resampled peaks into waveform layers when a sidecar exists.
- Reworked the artboard and audio-strip waveform rendering into an FL-style lane/grid display with beat markers, transient emphasis, low/mid/high coloring, and a center line.
- Added waveform panel status copy: "Real peaks loaded" when sidecar data is active, otherwise "Preview grid" with guidance to analyze/backfill the track.
- Updated docs to record that real correspondence depends on analyzed tracks with `peaks_url`.

### Problems Fixed

- The cover-art waveform no longer behaves like a static sine decoration; it now consumes track peak data when available and visibly communicates fallback preview state.

### Tests Performed

- `npm test -- src/components/cover-art/cover-art-document.test.ts src/lib/upload/cover-attach-options.test.ts src/lib/audio/visual-peaks.test.ts src/lib/upload/cover-attachment.test.ts src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.test.ts` - passed, 30 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/components/cover-art/CoverArtStudioClient.tsx src/components/cover-art/cover-art-document.ts src/components/cover-art/cover-art-document.test.ts src/lib/upload/cover-attach-options.ts src/lib/upload/cover-attach-options.test.ts src/app/api/tracks/route.ts` - passed with zero warnings.
- Playwright smoke against `http://localhost:3042/cover-art` - passed: waveform layer renders DAW bars, waveform panel controls show after selecting the waveform layer, old configuration copy absent, no horizontal overflow.

### Remaining Concerns

- Real waveform correspondence requires analyzed tracks with `peaks_url`; unauthenticated headless browser sessions still show expected 401s and therefore use preview-grid state.
- The waveform is still an editable DOM/SVG layer, not yet a full audio-synced animation/displacement engine.
- Compact and expanded player redesign from the new prompt remains a separate downstream pass.

## 2026-07-25 - Cover Art Waveform Analysis Action

### Skills Used

- `cover-waveform-player`: added a route-backed path from preview-grid waveform art to real peak sidecar data.
- `audio-player-engineering`: reused the existing `/api/tracks/[id]/peaks` analysis path without adding another audio engine.
- `qa-and-regression-testing`: verified helper behavior, editor type/lint integrity, and browser presence of the action.

### Area Inspected

- `src/app/api/tracks/[id]/peaks/route.ts`
- `src/components/cover-art/CoverArtStudioClient.tsx`
- `src/lib/upload/cover-waveform-analysis.ts`

### Changes Made

- Added `src/lib/upload/cover-waveform-analysis.ts` to POST to `/api/tracks/[id]/peaks` and return the resulting `peaks_url`.
- Added `src/lib/upload/cover-waveform-analysis.test.ts` for successful analysis, already-present sidecars, missing track IDs, API errors, and malformed success payloads.
- Added an `Analyze waveform` action to the Cover Art Studio waveform panel.
- On successful analysis, the editor updates the selected track source option with the new `peaksUrl`; `useVisualPeaks` then reloads and upgrades the artwork waveform from preview grid to real peaks.
- Kept the action disabled for non-track sources, already-real peak data, and active analysis.

### Problems Fixed

- Producers now have an in-editor path to turn preview-grid waveform art into beat-corresponding waveform art when a selected track lacks peak data.

### Tests Performed

- `npm test -- src/lib/upload/cover-waveform-analysis.test.ts src/components/cover-art/cover-art-document.test.ts src/lib/upload/cover-attach-options.test.ts src/lib/audio/visual-peaks.test.ts src/lib/upload/cover-attachment.test.ts src/lib/upload/generated-cover-upload.test.ts src/lib/upload/image-upload-client.test.ts src/lib/upload/image-validation.test.ts src/app/api/upload/image/route.test.ts` - passed, 33 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/components/cover-art/CoverArtStudioClient.tsx src/components/cover-art/cover-art-document.ts src/components/cover-art/cover-art-document.test.ts src/lib/upload/cover-waveform-analysis.ts src/lib/upload/cover-waveform-analysis.test.ts src/lib/upload/cover-attach-options.ts src/lib/upload/cover-attach-options.test.ts src/app/api/tracks/route.ts` - passed with zero warnings.
- Playwright smoke against `http://localhost:3042/cover-art` - passed: waveform analysis action and waveform status visible, no horizontal overflow.

### Remaining Concerns

- Full success-path browser QA requires an authenticated session, readable stored audio, and a track lacking `peaks_url`.
- Peak extraction can still fail when storage/audio decode fails; the UI surfaces the safe route error but does not yet offer alternate audio source selection.
- True playback-synced waveform animation and player redesign remain separate passes.

## 2026-07-25 - Public Store API Lint Cleanup

### Skills Used

- `beatstor-product-orchestrator`: continued from the current execution log and picked a narrow release-readiness cleanup.
- `database-and-api-architecture`: kept public catalog response typing explicit while preserving server-side redaction.
- `qa-and-regression-testing`: reran focused route tests, lint, typecheck, and production build.

### Area Inspected

- `src/app/api/store/route.ts`
- `src/app/store/[id]/page.tsx`
- `src/lib/store/public-media.ts`
- `src/components/ui/CoverImage.tsx`

### Changes Made

- Replaced broad public catalog `any` casts with local row types for tracks, tags, creator profiles, playlists, projects, play counts, and licenses.
- Added a small structural `StoreQuery` contract for the catalog route's shared Supabase filter/order helpers.
- Typed the local-store fallback rows without changing the JSON fallback response shape.
- Kept featured playlist/project track summaries redacted while retaining safe `has_wav`, `exclusive_sold`, and `stems_status` availability metadata.
- Removed the product-page `track as any` event metadata cast.
- Replaced product-page raw cover `<img>` usage with the existing `CoverImage` component, including hero blur background, related mini rows, and related cards.

### Problems Discovered

- Focused lint on `src/app/api/store/route.ts` and `src/app/store/[id]/page.tsx` had 54 `no-explicit-any` errors plus 4 warnings before this pass.
- The local fallback reads `creator_profiles`, but `local-store.ts` does not include it in its narrow table type; the route now handles that legacy table gap locally.
- A generic Supabase helper type triggered excessive TypeScript instantiation and was simplified to a structural awaited query shape.

### Problems Fixed

- `src/app/api/store/route.ts` and `src/app/store/[id]/page.tsx` now pass focused ESLint cleanly.
- Public catalog route keeps media redaction and safe availability metadata without private WAV URL exposure.
- Product detail images use the shared optimized/fallback cover component instead of page-local raw images.

### Tests Performed

- `npx eslint src/app/api/store/route.ts 'src/app/store/[id]/page.tsx'` - passed with zero warnings.
- `npm test -- src/app/api/store/route.test.ts src/app/api/store/catalog-scale.test.ts src/app/api/store/checkout/track-route.test.ts src/lib/store/license-availability.test.ts` - passed, 4 files and 19 tests.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed under escalation after sandboxed Turbopack failed to bind a local port.

### Remaining Concerns

- Production build still reports the known Turbopack NFT warnings tied to `next.config.ts -> src/lib/audio/convert.ts -> src/app/api/tracks/[id]/analyze/route.ts`.
- Full repository lint remains broader than this pass and may still include legacy findings outside these two files.

## 2026-07-25 - Turbopack NFT Warning Deployment Workaround

### Skills Used

- `beatstor-product-orchestrator`: selected the release-readiness gap from the progress map.
- `performance-optimization`: inspected the build warning class around ffmpeg conversion and tracing.
- `antigravity-testing-release`: reran focused audio/upload checks, typecheck, lint, and production build.
- `skill-creator`: re-read skill creation/update guidance because the original workspace request concerned local skills and progress-map maintenance.

### Area Inspected

- `src/lib/audio/convert.ts`
- `next.config.ts`
- `src/app/api/tracks/[id]/analyze/route.ts`
- `src/app/api/cron/backfill-previews/route.ts`
- `.codex/skills/beatstor-product-orchestrator/references/current-progress-map.md`

### Changes Made

- Added `docs/release-readiness.md` with an operator-facing note for the Turbopack NFT warning around audio conversion.
- Documented the deployable state: build passes, runtime `ffmpeg-static` import is already removed, conversion uses pipes, and explicit file tracing remains required for serverless preview generation.
- Documented the workaround: keep `ffmpeg-static` and `outputFileTracingIncludes`, or set `FFMPEG_BIN` to a host-provided binary and re-prove deployed preview generation before removing the trace include.
- Updated the Beatstor progress map to mark the warning as documented while keeping elimination open.

### Problems Discovered

- A test change that converted the static binary candidate to a `process.cwd()`-based runtime path with a Turbopack ignore comment increased the production build warning count from 10 to 15, so it was reverted.
- The warning is still tied to Turbopack/NFT tracing behavior, not TypeScript or route test failures.

### Problems Fixed

- The release-readiness tracker now has a concrete deployment workaround instead of repeatedly rediscovering the same warning.
- Future agents have a stable doc explaining why the explicit ffmpeg trace include should not be removed just to silence build output.

### Tests Performed

- `npx eslint src/lib/audio/convert.ts next.config.ts 'src/app/api/tracks/[id]/analyze/route.ts' src/app/api/cron/backfill-previews/route.ts` - passed with zero warnings.
- `npm test -- 'src/app/api/tracks/[id]/analyze/route.test.ts' src/lib/audio/preview.test.ts src/app/api/upload/complete/route.test.ts src/app/api/upload/init/route.test.ts src/app/api/upload/part/route.test.ts` - passed, 5 files and 28 tests.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed under escalation on the final worktree; Turbopack reported 12 NFT warnings in the known audio-conversion trace class.

### Remaining Concerns

- Turbopack NFT warnings are documented but not eliminated.
- A temporary `process.cwd()`-based ffmpeg path experiment increased the warning count from the prior baseline and was reverted before final verification.
- Deployed Vercel runtime preview-generation still needs a live verification pass with production env/storage credentials.

## 2026-07-25 - Local Store Typing And API Fallback Cleanup

### Skills Used

- `beatstor-product-orchestrator`: selected repository-wide lint/type readiness as the next verifiable prompt gap.
- `database-and-api-architecture`: tightened the JSON local-store fallback data layer and nearby API route contracts.
- `antigravity-testing-release`: ran focused lint, TypeScript, local-store-backed route tests, and production build.

### Area Inspected

- `src/lib/local-store.ts`
- `src/lib/db.ts`
- `src/lib/actions/profile.ts`
- `src/app/api/share/route.ts`
- `src/app/api/share/[token]/route.ts`
- `src/app/api/stems/[jobId]/route.ts`
- `src/app/api/tracks/route.ts`
- `src/app/api/tracks/[id]/versions/[versionId]/revert/route.ts`

### Changes Made

- Replaced `src/lib/local-store.ts`'s schema-wide `any[]` rows with generic local accessors and a typed table registry.
- Added `creator_profiles`, `licenses`, and `track_licenses` to the local JSON schema so fallback routes no longer need table-name casts for those owned tables.
- Made local-store `getAll`, `getById`, `insert`, `update`, and `query` generic so individual fallback routes can declare the row shape they actually use.
- Typed local fallback paths for profile actions, tokenized share delivery, stem polling/title lookup, bounded track listing, and track-version revert.
- Removed a duplicate `token` response spread in `POST /api/share`.
- Centralized share response redaction for `password_hash` and `preview_url` in small helpers.

### Problems Discovered

- `npm run lint` currently fails repository-wide with 620 errors and 166 warnings; this pass did not attempt the whole lint surface.
- Tightening `local-store.ts` exposed several routes that relied on implicit loose local rows for fallback behavior.
- `POST /api/share` returned `token` before spreading `data`, which TypeScript correctly flagged because `data` can also contain `token`.

### Problems Fixed

- `src/lib/local-store.ts` now passes focused ESLint with zero `no-explicit-any` errors.
- The touched local fallback API paths compile with explicit row contracts instead of inherited `any`.
- Public share fallback still strips `password_hash` and avoids exposing raw `preview_url` while preserving signed/CDN playback behavior.

### Tests Performed

- `npm run lint` - failed before the pass with 620 errors and 166 warnings, confirming full-repo lint remains a release-readiness gap.
- `npx eslint src/lib/local-store.ts src/lib/actions/profile.ts 'src/app/api/share/[token]/route.ts' src/app/api/share/route.ts 'src/app/api/stems/[jobId]/route.ts' 'src/app/api/tracks/[id]/versions/[versionId]/revert/route.ts' src/app/api/tracks/route.ts` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- src/app/api/store/route.test.ts src/app/api/store/catalog-scale.test.ts 'src/app/api/tracks/[id]/versions/route.test.ts' 'src/app/api/tracks/[id]/rate/route.test.ts' src/app/api/upload/complete/route.test.ts src/app/api/upload/init/route.test.ts` - passed, 5 files and 24 tests.
- `npm run build` - passed under escalation; Turbopack reported 13 warnings in the known documented audio-conversion trace class.

### Remaining Concerns

- Full repository lint still fails outside this focused file set.
- Several API and dashboard files still contain legacy `any` usage and React hook/image warnings.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Naming Helper Lint Coverage

### Skills Used

- `beatstor-product-orchestrator`: continued release-readiness work against the full prompt's lint/test gates.
- `antigravity-testing-release`: used the focused-check ladder for a pure helper plus route-import build coverage.

### Area Inspected

- `src/lib/naming.ts`
- `src/lib/naming.test.ts`

### Changes Made

- Replaced `src/lib/naming.ts`'s remaining Supabase/local-store `any` row casts with a small `NameRow` type.
- Added a shared `rowNames` helper so project and playlist naming normalize missing names consistently.
- Added `src/lib/naming.test.ts` covering filename title derivation, semantic stem names, and version-label increments.

### Problems Discovered

- `src/lib/naming.ts` had four focused `@typescript-eslint/no-explicit-any` lint errors.
- The helper had no direct regression test despite being used by upload, projects, playlists, stems, and version routes.

### Problems Fixed

- `src/lib/naming.ts` now passes focused ESLint without `any`.
- Deterministic naming behavior now has a cheap Vitest guard.

### Tests Performed

- `npx eslint src/lib/naming.ts src/lib/naming.test.ts` - passed with zero warnings.
- `npm test -- src/lib/naming.test.ts` - passed, 1 file and 3 tests.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed under escalation; Turbopack reported 17 warnings in the known documented audio-conversion trace class.

### Remaining Concerns

- Full repository lint still fails outside the focused files cleaned in recent passes.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Debounced Callback React Lint Cleanup

### Skills Used

- `beatstor-product-orchestrator`: continued incremental release-readiness work against the full prompt gate.
- `antigravity-testing-release`: applied the focused lint/type/build verification ladder.

### Area Inspected

- `src/hooks/useDebouncedCallback.ts`
- Dashboard callers in library, projects, and playlists pages.

### Changes Made

- Reshaped `useDebouncedCallback` so `useCallback` receives an inline function expression accepted by the React compiler lint rule.
- Kept the existing public hook signature and debounce behavior intact; the cast now happens on the returned callback rather than around the callback argument.

### Problems Discovered

- `src/hooks/useDebouncedCallback.ts` failed `react-hooks/use-memo` because the first argument to `useCallback` was a cast expression instead of a plain inline function.

### Problems Fixed

- `src/hooks/useDebouncedCallback.ts` now passes focused ESLint.
- Dashboard debounced refresh helpers keep the same call shape while satisfying the stricter React lint rule.

### Tests Performed

- `npx eslint src/hooks/useDebouncedCallback.ts` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed under escalation; Turbopack reported 14 warnings in the known documented audio-conversion trace class.

### Remaining Concerns

- Full repository lint still fails outside the focused files cleaned in recent passes.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Tag Hook Response Parser Cleanup

### Skills Used

- `beatstor-product-orchestrator`: continued incremental release-readiness work against the full prompt gate.
- `antigravity-testing-release`: applied the focused lint, unit, typecheck, and production build verification ladder.

### Area Inspected

- `src/hooks/useContactTags.ts`
- `src/hooks/usePlaylistTags.ts`
- `src/lib/tags/rows.ts`
- `src/lib/tags/rows.test.ts`

### Changes Made

- Added `tagNamesFromRows` as a shared parser for Supabase/API tag row payloads.
- Updated contact and playlist tag hooks to use the shared parser instead of local `any` row maps.
- Added focused Vitest coverage for valid tag rows, malformed rows, and non-array payloads.

### Problems Discovered

- `src/hooks/useContactTags.ts` and `src/hooks/usePlaylistTags.ts` each had one focused `@typescript-eslint/no-explicit-any` lint error.
- The first unit test pass exposed a null-row crash in the parser, which was fixed before completion.

### Problems Fixed

- Both tag hooks now pass focused ESLint without `any`.
- Malformed tag responses are ignored safely, including null rows and non-array payloads.

### Tests Performed

- `npx eslint src/hooks/useContactTags.ts src/hooks/usePlaylistTags.ts src/lib/tags/rows.ts src/lib/tags/rows.test.ts` - passed with zero warnings.
- `npm test -- src/lib/tags/rows.test.ts` - passed, 1 file and 2 tests.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed under escalation; Turbopack reported 17 warnings in the known documented audio-conversion trace class.
- `git diff --check -- src/hooks/useContactTags.ts src/hooks/usePlaylistTags.ts src/lib/tags/rows.ts src/lib/tags/rows.test.ts docs/codex-execution-log.md` - passed.

### Remaining Concerns

- Full repository lint still fails outside the focused files cleaned in recent passes.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Contact Import Export Typing Cleanup

### Skills Used

- `repository-audit`: refreshed repository and prompt context before choosing the next release-readiness slice.
- `beatstor-product-orchestrator`: kept the full prompt acceptance map in view and selected a CRM helper cleanup that moves the broad lint gate forward.
- `antigravity-testing-release`: applied focused lint, helper tests, typecheck, contact test neighborhood, build, and full-lint recount.

### Area Inspected

- `src/lib/contacts/import.ts`
- `src/lib/contacts/export.ts`
- `src/lib/contacts/import-export.test.ts`
- `src/app/api/contacts/import/route.ts`

### Changes Made

- Replaced dynamic contact import column access with a typed `ContactImportColumn`/`ColumnMap` shape.
- Changed imported spreadsheet rows from `any[][]` to `unknown[][]`, normalizing cells only at the parser boundary.
- Removed the CSV exporter's `Contact` indexing cast by narrowing the export key union.
- Added focused Vitest coverage for alias inference, row normalization, validation errors, quoted CSV parsing, category inference, CSV escaping, and tag export.

### Problems Discovered

- `src/lib/contacts/import.ts` had eight focused `@typescript-eslint/no-explicit-any` errors.
- `src/lib/contacts/export.ts` had one focused `@typescript-eslint/no-explicit-any` error.
- Full repository lint remains dominated by dashboard page `any` usage and React compiler lint issues outside this slice.

### Problems Fixed

- Contact import/export helpers now pass focused ESLint without `any`.
- Contact import parsing has regression coverage for both happy paths and malformed email handling.

### Tests Performed

- `npx eslint src/lib/contacts/import.ts src/lib/contacts/export.ts src/lib/contacts/import-export.test.ts` - passed with zero warnings.
- `npm test -- src/lib/contacts/import-export.test.ts` - passed, 1 file and 6 tests.
- `npx tsc --noEmit` - passed.
- `npm test -- src/lib/contacts/import-export.test.ts src/lib/contacts/filters.test.ts src/lib/contacts/activity.test.ts src/lib/contacts/scoring.test.ts src/lib/contacts/tasks.test.ts` - passed, 5 files and 52 tests.
- `npm run build` - passed under escalation; Turbopack reported 7 warnings in the known documented audio-conversion trace class.
- `npm run lint` - still failed globally, now at 538 errors and 160 warnings.

### Remaining Concerns

- Full repository lint still fails outside the focused files cleaned in recent passes.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser verification for authenticated contacts import remains open because this pass only covered pure parser/export behavior and build integration.

## 2026-07-25 - Audio Offline Boundary Typing Cleanup

### Skills Used

- `repository-audit`: refreshed the current worktree and lint failure surface before selecting the next compact release-readiness slice.
- `beatstor-product-orchestrator`: kept the broad Beatstor prompt acceptance map in view while prioritizing the persistent player/audio lint lane.
- `antigravity-testing-release`: ran focused lint, audio helper tests, typecheck, production build, and full-lint recount.

### Area Inspected

- `src/hooks/useOfflineCache.ts`
- `src/lib/audio/engine.ts`
- `src/lib/audio/bpm.ts`
- `src/lib/audio/analyze.client.ts`
- `src/hooks/useWaveSurfer.ts`

### Changes Made

- Replaced offline download catch `any` with `errorMessage` handling.
- Added a typed Safari `webkitAudioContext` browser compatibility boundary in the studio audio engine.
- Declared small runtime contracts for `audio-decode`, `music-tempo`, and Essentia WASM dynamic imports.
- Replaced WaveSurfer plugin and media-element `any` casts with typed plugin/module/media boundary shapes.

### Problems Discovered

- The focused audio/offline file set had eight `@typescript-eslint/no-explicit-any` violations.
- Tightening WaveSurfer plugin typing initially exposed missing `addRegion` and `clearRegions` declarations in the local duck type.

### Problems Fixed

- The focused audio/offline file set now passes ESLint without explicit `any`.
- TypeScript now covers the minimal plugin and package-export contracts the app uses around WaveSurfer, Essentia, `audio-decode`, and `music-tempo`.

### Tests Performed

- `npx eslint src/hooks/useOfflineCache.ts src/lib/audio/engine.ts src/lib/audio/bpm.ts src/lib/audio/analyze.client.ts src/hooks/useWaveSurfer.ts` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- src/lib/audio/artwork-safety.test.ts src/lib/audio/seek-accessibility.test.ts src/lib/audio/visual-peaks.test.ts src/hooks/usePlayer.test.ts` - passed, 4 files and 14 tests.
- `npm run build` - passed under escalation; Turbopack reported 18 warnings in the known documented audio-conversion trace class.
- `npm run lint` - still failed globally, now at 530 errors and 160 warnings.

### Remaining Concerns

- Full repository lint still fails outside the focused files cleaned in recent passes.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser verification for playback, WaveSurfer regions, and offline caching remains open; this pass covered typing, tests, and build integration only.

## 2026-07-25 - Secure Delivery Storage Typing Cleanup

### Skills Used

- `repository-audit`: refreshed current secure delivery, storage, and token test files before editing.
- `beatstor-product-orchestrator`: kept the full marketplace prompt in view and selected a storage/stem entitlement lint slice tied to buyer fulfillment.
- `antigravity-testing-release`: ran focused lint, targeted buyer-token/stems/upload tests, typecheck, production build, and full-lint recount.

### Area Inspected

- `src/lib/stems/auto-deliver.ts`
- `src/lib/storage/multipart.ts`
- `src/lib/buyer-tokens.test.ts`
- `src/lib/audio/essentia.d.ts`

### Changes Made

- Added a typed `PendingStemPurchase` row shape for stem auto-delivery filtering and email sends.
- Replaced multipart retry catch `any` with an `unknown` error boundary.
- Replaced a `require('node:crypto')` call in buyer-token tests with an ESM `createHmac` import.
- Removed an older buyer-token test non-null assertion while the file was in hand.
- Tightened the Essentia declaration file to expose the minimal runtime methods used by analysis code instead of `Promise<any>`.

### Problems Discovered

- The focused secure delivery/storage file set had six lint errors: two stem auto-delivery `any` casts, one multipart catch `any`, one buyer-token `require`, and one Essentia declaration `any`.
- The first targeted test command failed because zsh expanded the `[jobId]` path; rerun with quoted path succeeded.
- TypeScript needed the buyer-token test secret narrowed before passing it to `createHmac`.

### Problems Fixed

- The focused secure delivery/storage file set now passes ESLint without explicit `any` or CommonJS test imports.
- Buyer-token HMAC tests remain explicit about the configured test secret while satisfying TypeScript.

### Tests Performed

- `npx eslint src/lib/stems/auto-deliver.ts src/lib/storage/multipart.ts src/lib/buyer-tokens.test.ts src/lib/audio/essentia.d.ts` - passed with zero warnings.
- `npm test -- src/lib/buyer-tokens.test.ts 'src/app/api/stems/[jobId]/route.test.ts' src/app/api/upload/complete/route.test.ts src/app/api/upload/init/route.test.ts src/app/api/upload/part/route.test.ts` - passed, 5 files and 23 tests.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed under escalation; Turbopack reported 15 warnings in the known documented audio-conversion trace class.
- `npm run lint` - still failed globally, now at 524 errors and 160 warnings.

### Remaining Concerns

- Full repository lint still fails outside the focused files cleaned in recent passes.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser/manual verification for purchased-file delivery and stem auto-delivery remains open because this pass covered typed boundaries and route/unit tests only.

## 2026-07-25 - Server Audio Analyzer Typing Cleanup

### Skills Used

- `repository-audit`: refreshed the server analyzer and adjacent audio route tests before editing.
- `beatstor-product-orchestrator`: kept the persistent-player and upload analysis acceptance lanes in view while reducing release lint debt.
- `antigravity-testing-release`: ran focused lint, analyzer route tests, typecheck, production build, and full-lint recount.

### Area Inspected

- `src/lib/audio/analyze.server.ts`
- `src/app/api/tracks/[id]/analyze/route.test.ts`

### Changes Made

- Added typed runtime contracts for the server-side `audio-decode` dynamic import.
- Added typed runtime contracts for the `music-tempo` constructor used by the server analyzer.
- Preserved the existing decode, ffmpeg fallback, BPM, key, and feature derivation behavior.

### Problems Discovered

- `src/lib/audio/analyze.server.ts` still had two `@typescript-eslint/no-explicit-any` errors at dynamic dependency boundaries.
- The production build still emits Turbopack NFT warnings from the known `next.config.ts -> src/lib/audio/convert.ts -> analyze route` trace.

### Problems Fixed

- `src/lib/audio/analyze.server.ts` now passes focused ESLint without explicit `any`.
- The dynamic audio decoder and tempo estimator imports are covered by TypeScript through the minimal shapes this app actually consumes.

### Tests Performed

- `npx eslint src/lib/audio/analyze.server.ts` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/tracks/[id]/analyze/route.test.ts' src/lib/audio/artwork-safety.test.ts src/lib/audio/visual-peaks.test.ts` - passed, 3 files and 11 tests.
- `npm run build` - passed under escalation; Turbopack reported 18 warnings in the known documented audio-conversion trace class.
- `npm run lint` - still failed globally, now at 520 errors and 160 warnings.

### Remaining Concerns

- Full repository lint still fails outside the focused files cleaned in recent passes.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser/manual verification for real audio upload analysis remains open because this pass covered typed boundaries, route tests, and build integration only.

## 2026-07-25 - Rating Hook React Compiler Cleanup

### Skills Used

- `repository-audit`: refreshed the current hook and rating call sites before editing.
- `beatstor-product-orchestrator`: kept the producer library/detail rating workflow in view while reducing release lint debt.
- `antigravity-testing-release`: ran focused lint, rating route tests, typecheck, production build, and full-lint recount.

### Area Inspected

- `src/hooks/useRating.ts`
- `src/components/tracks/StarRating.tsx`
- `src/components/tracks/TrackGridCard.tsx`
- `src/components/tracks/TrackCard.tsx`
- `src/app/api/tracks/[id]/rate/route.test.ts`

### Changes Made

- Removed the synchronous `setRating(initial)` effect that violated the React compiler `set-state-in-effect` rule.
- Replaced prop-to-state syncing with a derived rating value plus a same-track optimistic override.
- Keyed the optimistic override by `trackId` and the upstream `initial` value so parent refetches naturally return control to canonical data.
- Tightened failed rating response parsing with an `unknown` JSON body boundary.

### Problems Discovered

- `src/hooks/useRating.ts` still failed full lint with `react-hooks/set-state-in-effect`.
- The hook needed to preserve optimistic UI feedback for plain-fetch parents that do not participate in React Query caches.

### Problems Fixed

- `src/hooks/useRating.ts` now passes focused ESLint without the React compiler effect error.
- Rating UI still shows immediate optimistic changes, rolls back on error, and lets parent refetches replace local optimistic state.

### Tests Performed

- `npx eslint src/hooks/useRating.ts src/components/tracks/StarRating.tsx src/components/tracks/TrackGridCard.tsx src/components/tracks/TrackCard.tsx` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/tracks/[id]/rate/route.test.ts'` - passed, 1 file and 7 tests.
- `npm run build` - passed under escalation; Turbopack reported 14 warnings in the known documented audio-conversion trace class.
- `npm run lint` - still failed globally, now at 519 errors and 158 warnings.

### Remaining Concerns

- Full repository lint still fails outside the focused files cleaned in recent passes.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser verification for star rating interactions remains open because this pass covered hook lint, route behavior, typecheck, and build integration only.

## 2026-07-25 - Track Metadata BPM Draft Compiler Cleanup

### Skills Used

- `repository-audit`: refreshed the current metadata drawer and adjacent rating/track route tests before editing.
- `beatstor-product-orchestrator`: kept the producer library/detail metadata editing workflow in view while reducing release lint debt.
- `antigravity-testing-release`: ran focused lint, track/rating route tests, typecheck, production build, and full-lint recount.

### Area Inspected

- `src/components/tracks/drawer/TrackMetadataEditor.tsx`
- `src/components/tracks/TrackDetailsDrawer.tsx`
- `src/app/api/tracks/[id]/route.test.ts`
- `src/app/api/tracks/[id]/rate/route.test.ts`

### Changes Made

- Removed the synchronous BPM draft sync effect that violated `react-hooks/set-state-in-effect`.
- Replaced prop-to-state syncing with a derived BPM draft plus a keyed override by `track.id` and canonical BPM string.
- Cleared stale draft overrides after invalid or no-op commits so track switches and parent refetches naturally return control to canonical metadata.

### Problems Discovered

- `TrackMetadataEditor` still failed full lint with the React compiler `set-state-in-effect` rule.
- A broader focused lint including `TrackDetailsDrawer.tsx` still fails because that parent file has pre-existing `any` and minor warning debt outside this slice.

### Problems Fixed

- `TrackMetadataEditor` now passes focused ESLint without the React compiler effect error.
- BPM edits keep immediate local input feedback while canonical track BPM changes reset the draft without a sync effect.

### Tests Performed

- `npx eslint src/components/tracks/drawer/TrackMetadataEditor.tsx src/hooks/useRating.ts` - passed with zero warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/tracks/[id]/route.test.ts' 'src/app/api/tracks/[id]/rate/route.test.ts'` - passed, 2 files and 18 tests.
- `npm run build` - passed under escalation; Turbopack reported 13 warnings in the known documented audio-conversion trace class.
- `npm run lint` - still failed globally, now at 518 errors and 158 warnings.

### Remaining Concerns

- Full repository lint still fails outside the focused files cleaned in recent passes.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser verification for metadata BPM editing remains open because this pass covered component lint, track/rating route behavior, typecheck, and build integration only.

## 2026-07-25 - Track Listing Editor Lint Cleanup

### Skills Used

- `repository-audit`: refreshed the product spec, engineering notes, and current listing-editor lint context before editing.
- `beatstor-product-orchestrator`: kept the store-listing workflow in scope while reducing release blockers.
- `antigravity-testing-release`: ran focused component lint, typecheck, store/checkout route tests, production build, and full-lint recount.

### Area Inspected

- `src/components/tracks/TrackListingEditor.tsx`
- `src/app/api/tracks/store-summary/route.test.ts`
- `src/app/api/store/checkout/track-route.test.ts`

### Changes Made

- Removed the per-license price override sync effect that violated `react-hooks/set-state-in-effect`.
- Replaced that prop-to-state sync with a derived override draft keyed by license row id and canonical override price.
- Added a local `ListingTrack` shape for store-only fields consumed by the listing editor.
- Replaced generic `any` mutation values and PATCH payloads with explicit primitive unions.
- Cleaned the section-toggle ternary side effect, completed effect dependencies, and switched the cover preview to `next/image` while aliasing the lucide image icon.

### Problems Discovered

- `TrackListingEditor` still had a React compiler `set-state-in-effect` blocker in `LicenseTierRow`.
- The same component also had five explicit `any` errors and five lint warnings around toggle logic, effect dependencies, and cover image rendering.
- Build warnings remain in the known Turbopack NFT audio-conversion trace class.

### Problems Fixed

- `TrackListingEditor` now passes focused ESLint with zero errors and zero warnings.
- Per-license price override edits still retain local input feedback while server refetches return control to canonical row data.
- The listing editor no longer uses local explicit `any` for store-featured/scheduled fields, mutation values, upload errors, or patch payloads.

### Tests Performed

- `npx eslint src/components/tracks/TrackListingEditor.tsx --format json --output-file /tmp/antigravity-track-listing-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- src/app/api/tracks/store-summary/route.test.ts src/app/api/store/checkout/track-route.test.ts` - passed, 2 files and 9 tests.
- `npm run build` - passed under escalation; Turbopack reported 15 warnings in the known documented audio-conversion trace class.
- `npm run lint` - still failed globally, now at 512 errors and 153 warnings.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- `src/components/ui/Dropdown.tsx`, `src/components/studio/sections/StudioArrangement.tsx`, `src/components/studio/sections/StudioLastTake.tsx`, and `src/components/studio/sections/StudioWaveform.tsx` still show React compiler blockers in the global lint output.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser verification for the listing editor remains open because this pass covered component lint, typecheck, route tests, and build integration only.

## 2026-07-25 - Shared Dropdown Compiler Cleanup

### Skills Used

- `repository-audit`: refreshed the shared UI primitive and its dropdown-heavy call sites before editing.
- `beatstor-product-orchestrator`: prioritized a shared release blocker that affects dashboard filters, CRM selectors, share modals, and public store filtering.
- `antigravity-testing-release`: ran focused lint, typecheck, pure filter test suites, production build, and global lint recount.

### Area Inspected

- `src/components/ui/Dropdown.tsx`
- `src/components/crm/contacts-shared.tsx`
- `src/components/playlists/PlaylistFilterBar.tsx`
- `src/components/projects/ProjectFilterBar.tsx`
- `src/components/store/StoreSidebar.tsx`
- `src/components/crm/ContactsPagination.tsx`

### Changes Made

- Removed the synchronous `useLayoutEffect` positioning path that violated `react-hooks/set-state-in-effect`.
- Split dropdown coordinate measurement from coordinate state updates so initial positioning can be seeded from the open-click event.
- Kept post-mount menu height refinement asynchronous via `requestAnimationFrame`, preserving the existing upward-flip behavior.
- Added a typed pipeline-stage guard in `contacts-shared` to remove an adjacent explicit `any` found while linting dropdown consumers.

### Problems Discovered

- `Dropdown` still failed global lint with a React compiler `set-state-in-effect` error in the initial positioning effect.
- A broader focused lint over dropdown consumers found one unrelated explicit `any` in the CRM pipeline pill helper.
- The production build still emits Turbopack NFT warnings from the known audio-conversion trace class.

### Problems Fixed

- `Dropdown` now passes focused ESLint with zero errors and zero warnings.
- The focused dropdown consumer lint set now passes with zero errors and zero warnings.
- The CRM pipeline pill now narrows statuses through a local type guard instead of `status as any`.

### Tests Performed

- `npx eslint src/components/ui/Dropdown.tsx --format json --output-file /tmp/antigravity-dropdown-eslint.json` - passed with 0 errors and 0 warnings.
- `npx eslint src/components/ui/Dropdown.tsx src/components/playlists/PlaylistFilterBar.tsx src/components/projects/ProjectFilterBar.tsx src/components/store/StoreSidebar.tsx src/components/crm/ContactsPagination.tsx src/components/crm/contacts-shared.tsx` - passed.
- `npx tsc --noEmit` - passed.
- `npm test -- src/lib/contacts/filters.test.ts src/lib/projects/filters.test.ts src/lib/playlists/filters.test.ts src/lib/store/filters.test.ts` - passed, 4 files and 55 tests.
- `npm run build` - passed under escalation; Turbopack reported 16 warnings in the known documented audio-conversion trace class.
- `npm run lint` - still failed globally, now at 510 errors and 153 warnings.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- React compiler blockers remain in `src/components/studio/sections/StudioArrangement.tsx`, `src/components/studio/sections/StudioLastTake.tsx`, and `src/components/studio/sections/StudioWaveform.tsx`.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser verification for dropdown positioning and keyboard behavior remains open because this pass covered static checks, pure filter tests, and production build integration only.

## 2026-07-25 - Studio Compiler and Build Gate Cleanup

### Skills Used

- `repository-audit`: refreshed the studio section components, design-system build gate files, and current lint/build blockers before editing.
- `beatstor-product-orchestrator`: kept the studio sketchpad and release-readiness goal in scope while reducing compiler and production-build blockers.
- `antigravity-testing-release`: ran focused lint, typecheck, audio tests, production build, and global lint recount.

### Area Inspected

- `src/components/studio/sections/StudioLastTake.tsx`
- `src/components/studio/sections/StudioWaveform.tsx`
- `src/components/studio/sections/StudioArrangement.tsx`
- `src/app/dev/design-system/DesignSystemLabClient.tsx`
- `src/lib/upload/cover-attach-options.ts`

### Changes Made

- Replaced `Date.now()` in the last-take download filename with a stable filename derived from the take size and MIME type.
- Typed the WebKit audio-context fallback in studio waveform/arrangement components without `window as any`.
- Computed waveform hover time from tracked wrapper width instead of reading a ref during render.
- Deferred synchronous peaks-cache resets in studio waveform/arrangement effects to microtasks.
- Replaced arrangement order synchronization via effect state writes with a derived `effectiveOrder` used for rendering, playback config, reset state, and persistence.
- Moved the arrangement split-shortcut ref refresh into an effect and wrapped `splitAtPlayhead` in `useCallback`.
- Rewrote cover attach option normalization as a typed loop and deferred design-system attach-option loading resets to avoid React compiler state writes inside effects.

### Problems Discovered

- Focused studio lint exposed additional hidden React compiler issues after the first visible global errors were fixed.
- `npm run build` initially failed production typecheck in design-system cover attachment code before passing after the normalizer/load-state fixes.
- There is no arrangement route test file in the current tree; the attempted Vitest command ran only the two matching audio suites.

### Problems Fixed

- `StudioArrangement`, `StudioLastTake`, and `StudioWaveform` now pass focused ESLint with zero errors and zero warnings.
- The broader studio lint set now has zero errors; remaining studio warnings are in parent/picker files outside this slice.
- Production build is passing again after the cover attachment normalizer and design lab loader cleanup.

### Tests Performed

- `npx eslint src/components/studio/sections/StudioLastTake.tsx src/components/studio/sections/StudioWaveform.tsx src/components/studio/sections/StudioArrangement.tsx --format json --output-file /tmp/antigravity-studio-eslint.json` - passed with 0 errors and 0 warnings after cleanup.
- `npx eslint src/app/dev/design-system/DesignSystemLabClient.tsx src/components/studio/sections/StudioArrangement.tsx src/components/studio/sections/StudioLastTake.tsx src/components/studio/sections/StudioWaveform.tsx src/lib/upload/cover-attach-options.ts --format json --output-file /tmp/antigravity-studio-design-eslint.json` - passed with 0 errors and 0 warnings.
- `npx eslint src/components/studio/StudioWorkstation.tsx src/components/studio/sections/StudioArrangement.tsx src/components/studio/sections/StudioLastTake.tsx src/components/studio/sections/StudioWaveform.tsx src/components/studio/sections/StudioTrackPicker.tsx` - passed with 0 errors and 6 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- src/lib/audio/visual-peaks.test.ts src/lib/audio/artwork-safety.test.ts 'src/app/api/tracks/[id]/arrangement/route.test.ts'` - passed 2 matching files and 7 tests; no arrangement route test exists in the current tree.
- `npm run build` - passed under escalation after one earlier production typecheck failure in cover attachment code; Turbopack reported 11 warnings in the known documented audio-conversion trace class.
- `npm run lint` - still failed globally, now at 502 errors and 153 warnings.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The visible React compiler blocker cluster has moved to share/store surfaces, including `ClientShareVariant` in the latest global lint output.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser verification for studio waveform hover, arrangement splitting/reordering, and last-take download remains open because this pass covered static checks, audio helper tests, and production build integration only.

## 2026-07-25 - Client Share Variant Compiler Cleanup

### Skills Used

- `repository-audit`: refreshed the public share variant, cart contract, and share route tests before editing.
- `beatstor-product-orchestrator`: kept the buyer-facing client share and checkout flow in scope while reducing release lint blockers.
- `antigravity-testing-release`: ran focused component lint, typecheck, share/download/checkout route tests, production build, and full-lint recount.

### Area Inspected

- `src/components/share/variants/ClientShareVariant.tsx`
- `src/hooks/useCart.ts`
- `src/components/share/CartDrawer.tsx`
- `src/app/share/[token]/page.tsx`
- `src/app/projects/share/[token]/page.tsx`

### Changes Made

- Replaced the purchase banner sync effect with derived banner visibility from the current `purchase` search param.
- Added a typed `toCartTrack` adapter so public share tracks can be added to the persisted cart without `track as any`.
- Expanded the local share-track shape with optional cart-relevant fields and safe fallbacks for cart-required metadata.
- Removed unused icons and unused `waveRef` destructuring.
- Replaced hero, track cover, and now-playing cover `<img>` tags with `next/image` using `unoptimized` so tokenized/arbitrary share media remains safe while satisfying lint.

### Problems Discovered

- `ClientShareVariant` still failed global lint with a React compiler `set-state-in-effect` error on purchase banner state.
- The cart add path used an explicit `any` cast because share-page tracks were narrower than the global cart `Track` type.
- Focused lint also found seven warnings in the same component, mostly unused symbols and raw image elements.

### Problems Fixed

- `ClientShareVariant` now passes focused ESLint with zero errors and zero warnings.
- Adding a public share track to the cart is typed through a local adapter instead of a cast.
- Purchase banner dismissal still removes Stripe return params through `router.replace`, and the banner naturally closes from derived URL state.

### Tests Performed

- `npx eslint src/components/share/variants/ClientShareVariant.tsx --format json --output-file /tmp/antigravity-client-share-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/share/[token]/route.test.ts' 'src/app/api/share/[token]/download/route.test.ts' 'src/app/api/store/checkout/track-route.test.ts'` - passed, 3 files and 12 tests.
- `npm run build` - passed under escalation; Turbopack reported 15 warnings in the known documented audio-conversion trace class.
- `npm run lint` - still failed globally, now at 498 errors and 146 warnings.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- Share/store lint debt remains in `PublicPlayer`, `ShareModal`, `ShareTrackDetailsDrawer`, `ShareWaveformVinyl`, the producer/rapper/friend variants, and store modal/builder components.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser verification for client-share purchase banner dismissal, cart add, image rendering, and checkout drawer behavior remains open because this pass covered static checks, route tests, and production build integration only.

## 2026-07-25 - Compact Share Component Lint Cleanup

### Skills Used

- `repository-audit`: refreshed compact public share player/detail/vinyl components and the cart/player contracts before editing.
- `beatstor-product-orchestrator`: kept public share listening, buyer detail, and checkout/cart behavior in scope while reducing release lint debt.
- `antigravity-testing-release`: ran focused share component lint, typecheck, share/download/checkout route tests, production build, and full-lint recount.

### Area Inspected

- `src/components/share/PublicPlayer.tsx`
- `src/components/share/ShareTrackDetailsDrawer.tsx`
- `src/components/share/ShareWaveformVinyl.tsx`
- `src/components/player/WavePlayer.tsx`
- `src/hooks/useCart.ts`

### Changes Made

- Replaced `PublicPlayer` explicit `any` props with typed public share link/track shapes.
- Guarded bcrypt unlock against a missing password hash before comparing.
- Replaced raw share cover images in compact share components with `next/image` using `unoptimized` for arbitrary/tokenized share media.
- Added typed adapters from narrow public share tracks to the app cart/player `Track` contract.
- Replaced `track as any` casts in share detail cart adds and vinyl WavePlayer promotion paths.

### Problems Discovered

- Compact share components still had four explicit `any` errors and five raw/unused-image warnings.
- `PublicPlayer` password unlock accepted a nullable password hash even though `bcrypt.compare` requires a string.

### Problems Fixed

- `PublicPlayer`, `ShareTrackDetailsDrawer`, and `ShareWaveformVinyl` now pass focused ESLint with zero errors and zero warnings.
- Share detail cart adds and vinyl playback promotion paths are typed through local adapters instead of casts.
- The locked public player now handles missing hashes without passing null/undefined into bcrypt.

### Tests Performed

- `npx eslint src/components/share/PublicPlayer.tsx src/components/share/ShareTrackDetailsDrawer.tsx src/components/share/ShareWaveformVinyl.tsx --format json --output-file /tmp/antigravity-share-compact-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/share/[token]/route.test.ts' 'src/app/api/share/[token]/download/route.test.ts' 'src/app/api/store/checkout/track-route.test.ts'` - passed, 3 files and 12 tests.
- `npm run build` - passed under escalation; Turbopack reported 13 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 494 errors and 141 warnings across 149 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- Share/store lint debt remains in `ShareModal`, producer/rapper/friend variants, store modals, store editor/dashboard files, and broader explicit-any clusters.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser verification for public player unlock, share detail cart add, vinyl image rendering, and WavePlayer promotion remains open because this pass covered static checks, route tests, and build integration only.

## 2026-07-25 - Project Share API Typing Cleanup

### Skills Used

- `repository-audit`: inspected the public project share API route, local-store generics, and adjacent share/project API tests before editing.
- `beatstor-product-orchestrator`: kept tokenized project, playlist, single-track, and paid bundle access behavior aligned with the public share/store product flows.
- `antigravity-testing-release`: ran focused route lint, typecheck, adjacent API tests, production build, and full-lint recount.

### Area Inspected

- `src/app/api/projects/share/[token]/route.ts`
- `src/lib/local-store.ts`
- `src/app/api/share/[token]/route.test.ts`
- `src/app/api/share/[token]/download/route.test.ts`
- `src/app/api/store/projects/[id]/route.test.ts`
- `src/app/api/links/route.test.ts`

### Changes Made

- Added local row interfaces for project shares, paid project access, projects, playlists, tracks, junction rows, stems, licenses, and creator profiles.
- Replaced explicit `any` casts in local fallback, playlist share, track share, project share, license loading, helpers, and catch blocks.
- Added a generic `redactUserId` helper to remove owner fields without unused destructuring warnings.
- Added an `errorMessage` helper for unknown catch values.
- Guarded local fallback project-share rows that lack `project_id` before resolving project tracks.

### Problems Discovered

- The route had 35 explicit-`any` lint errors and four warnings across share row shaping and helper functions.
- TypeScript surfaced a real nullable `project_id` path in local-store fallback once the rows were typed.
- There is no direct `src/app/api/projects/share/[token]/route.test.ts` in the current tree.

### Problems Fixed

- `src/app/api/projects/share/[token]/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Public project, playlist, single-track, and paid-access response shaping now uses typed local route contracts instead of broad casts.
- API error responses now handle unknown thrown values without assuming an `Error` object.

### Tests Performed

- `npx eslint 'src/app/api/projects/share/[token]/route.ts' --format json --output-file /tmp/antigravity-project-share-route-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/share/[token]/route.test.ts' 'src/app/api/share/[token]/download/route.test.ts' 'src/app/api/store/projects/[id]/route.test.ts' src/app/api/links/route.test.ts` - passed, 4 files and 11 tests.
- `npm run build` - passed under escalation; Turbopack reported 12 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 459 errors and 137 warnings across 148 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are now dashboard library, store detail API, store editor, Stripe webhook, analytics, and smaller share/store route files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/projects/share/[token]` is still missing; this pass used adjacent share/project route tests plus typecheck/build integration.

## 2026-07-25 - Store Detail API Typing Cleanup

### Skills Used

- `repository-audit`: inspected the public store detail API route, store media redaction helper, local-store generics, and nearby store route tests before editing.
- `beatstor-product-orchestrator`: kept track detail, license tier resolution, related beats, fans-also-bought, voice tags, and public-media redaction aligned with the storefront product surface.
- `antigravity-testing-release`: ran focused store-detail route lint, typecheck, adjacent store API tests, production build, and full-lint recount.

### Area Inspected

- `src/app/api/store/[id]/route.ts`
- `src/lib/store/public-media.ts`
- `src/lib/local-store.ts`
- `src/app/api/store/route.test.ts`
- `src/app/api/store/projects/[id]/route.test.ts`
- `src/app/api/store/catalog-scale.test.ts`
- `src/app/api/store/facets/route.test.ts`

### Changes Made

- Added route-local contracts for store tracks, creator profiles, license rows, track-license links, public license tiers, purchase rows, and tag rows.
- Replaced explicit `any` casts in license resolution, legacy fallback pricing, local-store fallback, seller lookup, related-track loading, co-purchase ranking, media redaction, voice-tag attachment, and tags.
- Added a typed `stripUserId` helper so product, related, and fans-also-bought tracks drop owner fields before public response shaping.
- Normalized custom license tier limits to `null` in the public payload when source rows omit them.

### Problems Discovered

- The route had 29 explicit-`any` lint errors and one unused destructuring warning.
- TypeScript required custom license tier `streaming_limit` and `distribution_limit` to be normalized to match the public tier contract.
- There is no direct `src/app/api/store/[id]/route.test.ts` in the current tree.

### Problems Fixed

- `src/app/api/store/[id]/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Store detail public response shaping now uses typed route-local contracts instead of broad casts.
- Voice-tag metadata is attached through typed public track payload fields after owner-field redaction.

### Tests Performed

- `npx eslint 'src/app/api/store/[id]/route.ts' --format json --output-file /tmp/antigravity-store-id-route-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- src/app/api/store/route.test.ts 'src/app/api/store/projects/[id]/route.test.ts' src/app/api/store/catalog-scale.test.ts src/app/api/store/facets/route.test.ts` - passed, 4 files and 11 tests.
- `npm run build` - passed under escalation; Turbopack reported 8 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 430 errors and 136 warnings across 147 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are now dashboard library, store editor, Stripe webhook, analytics, webhook tests, and smaller share/store route files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/store/[id]` is still missing; this pass used adjacent store route tests plus typecheck/build integration.

## 2026-07-25 - Store Playlist API Typing Cleanup

### Skills Used

- `repository-audit`: inspected the public store playlist API route, storefront route tests, and current lint baseline before editing.
- `beatstor-product-orchestrator`: kept featured playlist detail behavior aligned with the public storefront flow where playlists sell individual tracks through cart licensing.
- `antigravity-testing-release`: ran focused store playlist lint, typecheck, nearby store API tests, production build, and full-lint recount.

### Area Inspected

- `src/app/api/store/playlists/[id]/route.ts`
- `src/lib/store/public-media.ts`
- `src/app/api/store/route.test.ts`
- `src/app/api/store/projects/[id]/route.test.ts`
- `src/app/api/store/catalog-scale.test.ts`
- `src/app/api/store/facets/route.test.ts`

### Changes Made

- Added route-local contracts for featured playlists, playlist-track junctions, public playlist tracks, and creator profile pricing fallback fields.
- Replaced explicit `any` casts in seller lookup, junction handling, track map construction, creator sanitization, profile pricing fallbacks, and public playlist response shaping.
- Kept public media redaction and URL sanitization behavior unchanged while typing the response pipeline.

### Problems Discovered

- The route had ten explicit-`any` lint errors across store playlist response shaping.
- TypeScript required one Supabase track-row array cast to be explicit through `unknown` because the generated client returned its generic error shape.
- There is no direct `src/app/api/store/playlists/[id]/route.test.ts` in the current tree.

### Problems Fixed

- `src/app/api/store/playlists/[id]/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Store-featured playlist public response shaping now uses typed route-local contracts instead of broad casts.
- Creator hero URL sanitization and pricing fallback extraction are typed directly from the creator profile contract.

### Tests Performed

- `npx eslint 'src/app/api/store/playlists/[id]/route.ts' --format json --output-file /tmp/antigravity-store-playlist-route-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- src/app/api/store/route.test.ts 'src/app/api/store/projects/[id]/route.test.ts' src/app/api/store/catalog-scale.test.ts src/app/api/store/facets/route.test.ts` - passed, 4 files and 11 tests.
- `npm run build` - passed under escalation; Turbopack reported 16 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 420 errors and 136 warnings across 146 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are still dashboard library, store editor, Stripe webhook, analytics, webhook tests, and smaller share/store route files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/store/playlists/[id]` is missing; this pass used adjacent store route tests plus typecheck/build integration.

## 2026-07-25 - Project Access Delivery Typing and Cover Art Restore

### Skills Used

- `repository-audit`: inspected the token-gated project access API, direct route tests, cover-art pages, shared cover-art document helper, and the current execution log before editing.
- `beatstor-product-orchestrator`: kept post-purchase project delivery and cover-art studio routing aligned with the product prompt while clearing release blockers.
- `antigravity-testing-release`: ran focused lint, direct bundle access tests, typecheck, production build, and full-lint recount.

### Area Inspected

- `src/app/api/store/projects/access/[token]/route.ts`
- `src/app/api/store/projects/access/[token]/route.test.ts`
- `src/app/(dashboard)/cover-art/page.tsx`
- `src/app/dev/design-system/page.tsx`
- `src/components/cover-art/cover-art-document.ts`
- `src/components/cover-art/CoverArtStudioClient.tsx`

### Changes Made

- Added route-local contracts for project access links, projects, project-track junctions, access tracks, track tags, public access tracks, and creator profiles.
- Replaced explicit `any` casts in token expiry checks, project lookup, seller lookup, track map creation, tag attachment, creator sanitization, safe project redaction, and granted-at response shaping.
- Restored `src/components/cover-art/CoverArtStudioClient.tsx`, which two pages already imported and the execution log identified as the intended shared cover-art implementation path.
- Implemented the restored cover-art client with direction/source controls, SVG preview, layer list, and SVG download using the existing `cover-art-document` renderer.

### Problems Discovered

- The project access delivery route had seven explicit-`any` lint errors and one unused destructuring warning.
- `npx tsc --noEmit` exposed that `src/components/cover-art/CoverArtStudioClient.tsx` was missing even though `/cover-art` and `/dev/design-system` imported it.
- The direct bundle access route test existed and covered the key no-PII/access-token download URL contract.

### Problems Fixed

- `src/app/api/store/projects/access/[token]/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Project bundle delivery response shaping is typed while preserving token-gated download URLs and keeping `buyer_email` out of the response.
- TypeScript no longer fails on the missing shared cover-art client import.

### Tests Performed

- `npx eslint 'src/app/api/store/projects/access/[token]/route.ts' src/components/cover-art/CoverArtStudioClient.tsx 'src/app/(dashboard)/cover-art/page.tsx' src/app/dev/design-system/page.tsx --format json --output-file /tmp/antigravity-project-access-coverart-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/store/projects/access/[token]/route.test.ts'` - passed, 1 file and 4 tests.
- `npm run build` - passed under escalation; Turbopack reported 16 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 413 errors and 135 warnings across 145 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are still dashboard library, store editor, Stripe webhook, analytics, webhook tests, and smaller share/store route files.
- Turbopack NFT warnings remain documented but not eliminated.
- Browser verification for the restored cover-art client remains open; this pass covered static rendering/type/build checks and the bundle delivery route test only.

## 2026-07-25 - Store Offer Response Typing Cleanup

### Skills Used

- `repository-audit`: inspected the buyer offer response route, nearby commerce tests, cover-art client state, and current lint baseline before editing.
- `beatstor-product-orchestrator`: kept the producer response flow for buyer offers aligned with the storefront commerce model and exclusive-rights checkout path.
- `antigravity-testing-release`: ran focused route/component lint, typecheck, nearby commerce tests, production build, and full-lint recount.

### Area Inspected

- `src/app/api/store/offer/[id]/route.ts`
- `src/components/cover-art/CoverArtStudioClient.tsx`
- `src/app/api/store/checkout/route.test.ts`
- `src/app/api/store/checkout/track-route.test.ts`
- `src/app/api/store/projects/access/[token]/route.test.ts`

### Changes Made

- Added route-local contracts for buyer offer rows, track readiness rows, and creator contact rows.
- Replaced explicit `any` casts in offer ownership checks, offer field extraction, exclusive-sold readiness lookup, and producer reply-to lookup.
- Cleaned the restored cover-art client so its download helper uses `window.document`, its keyboard effect references already-declared helpers, and its direction action is not named like a React hook.

### Problems Discovered

- The offer response route had seven explicit-`any` lint errors across offer row and creator profile shaping.
- The restored cover-art client needed a few React compiler/lint cleanups before focused lint could stay green.
- There is no direct `src/app/api/store/offer/[id]/route.test.ts` in the current tree.

### Problems Fixed

- `src/app/api/store/offer/[id]/route.ts` now passes focused ESLint with zero errors and zero warnings.
- The offer accept/counter/decline path remains typed while preserving Stripe payment-link creation, stems-pending metadata, exclusive-sold guard, and best-effort buyer email behavior.
- The touched cover-art client now passes focused ESLint and no longer blocks TypeScript.

### Tests Performed

- `npx eslint 'src/app/api/store/offer/[id]/route.ts' src/components/cover-art/CoverArtStudioClient.tsx --format json --output-file /tmp/antigravity-store-offer-coverart-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- src/app/api/store/checkout/route.test.ts src/app/api/store/checkout/track-route.test.ts 'src/app/api/store/projects/access/[token]/route.test.ts'` - passed, 3 files and 20 tests.
- `npm run build` - passed under escalation; Turbopack reported 13 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 406 errors and 135 warnings across 144 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics, webhook tests, share checkout/analytics, and several small API route files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/store/offer/[id]` is missing; this pass used nearby checkout and project-access route tests plus typecheck/build integration.

## 2026-07-25 - Share Checkout Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the tokenized share checkout flow aligned with the public share and commerce requirements.
- `antigravity-testing-release`: ran focused route lint, typecheck, nearby share/store checkout tests, production build, and full-lint recount.

### Area Inspected

- `src/app/api/share/[token]/checkout/route.ts`
- `src/app/api/share/[token]/route.test.ts`
- `src/app/api/share/[token]/download/route.test.ts`
- `src/app/api/store/checkout/route.test.ts`
- `src/app/api/store/checkout/track-route.test.ts`

### Changes Made

- Added route-local contracts for share checkout body items, project share rows, legacy share rows, creator price profiles, tracks, license tiers, track-license overrides, and Stripe line item payloads.
- Replaced explicit `any` casts in cart item parsing, share token resolution, creator fallback pricing, track lookup, custom license lookup, override loading, line-item construction, and profile default pricing.
- Added a narrow `isShareCheckoutItem` guard so malformed cart item entries are ignored before checkout validation.

### Problems Discovered

- The share checkout route had nine explicit-`any` lint errors across request parsing and server-side pricing resolution.
- There is no direct `src/app/api/share/[token]/checkout/route.test.ts` in the current tree.

### Problems Fixed

- `src/app/api/share/[token]/checkout/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Server-side share checkout pricing remains typed while preserving custom tier overrides, legacy fallback prices, share discounts, Stripe metadata, and project-vs-legacy share return URLs.

### Tests Performed

- `npx eslint 'src/app/api/share/[token]/checkout/route.ts' --format json --output-file /tmp/antigravity-share-checkout-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/share/[token]/route.test.ts' 'src/app/api/share/[token]/download/route.test.ts' src/app/api/store/checkout/route.test.ts src/app/api/store/checkout/track-route.test.ts` - passed, 4 files and 21 tests.
- `npm run build` - passed under escalation; Turbopack reported 10 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 397 errors and 135 warnings across 143 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics, webhook tests, share analytics, and several small API route files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/share/[token]/checkout` is missing; this pass used adjacent share and store checkout tests plus typecheck/build integration.

## 2026-07-25 - Share Analytics Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the share analytics route aligned with the prompt's producer visibility into opens, plays, interest, and buyer/share behavior.
- `antigravity-testing-release`: ran focused route lint, typecheck, adjacent share/store checkout tests, production build, and full-lint recount.

### Area Inspected

- `src/app/api/share/[token]/analytics/route.ts`
- `src/components/cover-art/cover-art-document.ts`
- `src/app/api/share/[token]/route.test.ts`
- `src/app/api/share/[token]/download/route.test.ts`
- `src/app/api/store/checkout/route.test.ts`
- `src/app/api/store/checkout/track-route.test.ts`

### Changes Made

- Added route-local contracts for share analytics links, share play rows, and share analytics track rows.
- Replaced explicit `any` casts in Supabase and local-store share analytics row handling.
- Typed owner-gated share lookup, play aggregation, track-title mapping, local fallback filtering, and unknown catch handling.
- Confirmed a transient cover-art document build error was not present in the current file and that the live file typechecked.

### Problems Discovered

- The share analytics route had seven explicit-`any` lint errors across plays/tracks/share state, local fallback filtering, and catch handling.
- There is no direct `src/app/api/share/[token]/analytics/route.test.ts` in the current tree.
- The first production build attempt reported a stale/intermediate `cover-art-document.ts` type error about `index`; the live file already used `bar.index`, and follow-up typecheck/build passed.

### Problems Fixed

- `src/app/api/share/[token]/analytics/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Share analytics aggregation now uses typed rows while preserving owner-only Supabase access, local fallback behavior, 14-day timeline buckets, unique listener counts, and by-track totals.
- Build verification is back to passing after confirming the live cover-art document state.

### Tests Performed

- `npx eslint 'src/app/api/share/[token]/analytics/route.ts' --format json --output-file /tmp/antigravity-share-analytics-eslint.json` - passed with 0 errors and 0 warnings.
- `npx eslint 'src/app/api/share/[token]/analytics/route.ts' src/components/cover-art/cover-art-document.ts --format json --output-file /tmp/antigravity-share-analytics-coverdoc-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/share/[token]/route.test.ts' 'src/app/api/share/[token]/download/route.test.ts' src/app/api/store/checkout/route.test.ts src/app/api/store/checkout/track-route.test.ts` - passed, 4 files and 21 tests.
- `npm run build` - passed under escalation after one stale/intermediate typecheck failure; Turbopack reported 17 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 390 errors and 135 warnings across 143 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/share/[token]/analytics` is missing; this pass used adjacent share and checkout route tests plus typecheck/build integration.

## 2026-07-25 - Audio Diagnostics Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the playback diagnostics route aligned with the prompt's upload, R2 storage, preview, and waveform reliability requirements.
- `antigravity-testing-release`: ran focused route lint, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/audio/diagnostics/route.ts`

### Changes Made

- Added route-local contracts for sampled track rows, per-track diagnostic entries, and the full diagnostics response.
- Replaced loose `Record<string, any>` response shaping with a typed diagnostics payload.
- Typed Supabase sampled track iteration and hint filters for host mismatches, dead R2 responses, and unreachable audio URLs.

### Problems Discovered

- The audio diagnostics route had six explicit-`any` lint errors across response shaping, sampled entries, and result filters.
- There is no diagnostics-specific test file in the current tree.

### Problems Fixed

- `src/app/api/audio/diagnostics/route.ts` now passes focused ESLint with zero errors and zero warnings.
- The owner-gated playback diagnostics behavior is preserved, including environment hints, R2 host mismatch detection, server-side `HEAD` checks, and per-track reachability summaries.

### Tests Performed

- `npx eslint 'src/app/api/audio/diagnostics/route.ts' --format json --output-file /tmp/antigravity-audio-diagnostics-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "audio/diagnostics|diagnostics" src -g '*test*'` - found no direct diagnostics route test.
- `npm run build` - passed under escalation; Turbopack reported 13 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 383 errors and 135 warnings across 141 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, track announce, cron announce drops, project export, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/audio/diagnostics` is missing; this pass used focused lint, typecheck, and production build coverage.

## 2026-07-25 - Announce Drops Cron Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the follower new-drop digest cron aligned with the prompt's public storefront discovery and producer sales/outreach loops.
- `antigravity-testing-release`: ran focused route lint, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/cron/announce-drops/route.ts`

### Changes Made

- Added route-local contracts for pending drop rows, follower email rows, and creator profile rows.
- Replaced explicit `any` casts in pending-beat filtering, seller grouping, follower email extraction, and producer-name lookup.
- Added a small string guard so follower email de-duplication yields a typed `string[]`.

### Problems Discovered

- The announce-drops cron had six explicit-`any` lint errors across Supabase row handling and digest email shaping.
- There is no direct `src/app/api/cron/announce-drops/route.test.ts` in the current tree.

### Problems Fixed

- `src/app/api/cron/announce-drops/route.ts` now passes focused ESLint with zero errors and zero warnings.
- The CRON_SECRET gate, pending-drop cap, seller batching, up-front `drop_notified_at` stamping, follower digest delivery, and summary response behavior are preserved.

### Tests Performed

- `npx eslint 'src/app/api/cron/announce-drops/route.ts' --format json --output-file /tmp/antigravity-cron-announce-drops-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "announce-drops|drop digests|CRON_SECRET" src -g '*test*'` - found no direct announce-drops cron test.
- `npm run build` - passed under escalation; Turbopack reported 18 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 377 errors and 135 warnings across 140 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, track announce, project export, project share tracks, sales resend, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/cron/announce-drops` is missing; this pass used focused lint, typecheck, and production build coverage.

## 2026-07-25 - Project Share Tracks Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept collaborative project-share editing aligned with the prompt's tokenized project share surface and project workflow.
- `antigravity-testing-release`: ran focused route lint, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/projects/share/[token]/tracks/route.ts`
- `src/components/player/CoverWaveform.tsx`
- `src/components/player/PlayerBar.tsx`

### Changes Made

- Added route-local contracts for editor project-share rows and project-track position rows.
- Replaced explicit `any` casts in request body handling, share-link validation, junction validation, omitted-track ordering, update scoping, and catch handling.
- Preserved full-list and partial-reorder behavior while keeping editors limited to tracks already in the shared project.

### Problems Discovered

- The project-share tracks route had six explicit-`any` lint errors across share row, junction row, reorder, and catch handling.
- There is no direct `src/app/api/projects/share/[token]/tracks/route.test.ts` in the current tree.
- The first `npx tsc --noEmit` attempt reported a stale prop mismatch for `CoverWaveform.statusDetail`; the live component already declared the prop, and the follow-up TypeScript run passed.

### Problems Fixed

- `src/app/api/projects/share/[token]/tracks/route.ts` now passes focused ESLint with zero errors and zero warnings.
- The Supabase-only editor reorder route remains password-aware, revocation/expiration-aware, role-gated, non-additive, and updates `projects.updated_at` after applying positions.

### Tests Performed

- `npx eslint 'src/app/api/projects/share/[token]/tracks/route.ts' --format json --output-file /tmp/antigravity-project-share-tracks-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed on rerun after one stale/intermediate `CoverWaveform.statusDetail` mismatch.
- `rg -n "projects/share|project_shares|x-share-password|track_ids" src -g '*test*'` - found nearby share/project tests but no direct project-share tracks route test.
- `npm run build` - passed under escalation; Turbopack reported 13 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 371 errors and 135 warnings across 139 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, track announce, project export, sales resend, store account routes, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/projects/share/[token]/tracks` is missing; this pass used focused lint, typecheck, and production build coverage.

## 2026-07-25 - Player Stream Failure State Refinement

### Skills Used

- `beatstor-product-orchestrator`: continued the prompt-aligned player/cover-art work without drifting into a separate surface.
- `audio-player-engineering`: kept one headless audio engine and normalized UI state around buffering, missing previews, autoplay prompts, and failed streams.
- `cover-waveform-player`: preserved artwork readability in the expanded cover-waveform player while exposing retry/status affordances.
- `qa-and-regression-testing`: ran focused player/audio tests, TypeScript, lint, and browser smoke checks.

### Area Inspected

- `src/hooks/usePlayer.ts`
- `src/components/player/SimpleAudioEngine.tsx`
- `src/components/player/PlayerBar.tsx`
- `src/components/player/CoverWaveform.tsx`

### Changes Made

- Added `src/lib/audio/player-status.ts` to derive player-facing stream status from `audio_url`, buffering, play state, and playback errors.
- Added `src/lib/audio/player-status.test.ts` covering missing previews, autoplay prompts, buffering, and normal metadata labels.
- Updated the bottom player pill to show normalized unavailable/buffering labels and to disable the primary Play button when no preview URL exists.
- Updated global Space shortcut handling so it does not toggle playback for tracks without an audio URL.
- Updated the expanded `CoverWaveform` failure UI from a top artwork overlay to a compact inline status strip with an optional `Retry` button.
- Passed the normalized status detail into `CoverWaveform` so failed streams and browser tap-to-play prompts are visible without hiding the cover art.

### Problems Discovered

- The expanded cover-waveform failure panel covered the artwork more heavily than the new cover-art/player prompt wants.
- Tracks with no `audio_url` could still visually toggle the player even though the headless engine had nothing to load.
- Browser smoke tests that hit real catalogue tracks still show existing R2 CORS failures for some preview/peaks assets unrelated to the seeded player-state check.

### Problems Fixed

- Missing-preview tracks now show `Preview unavailable` / `No audio`, disable primary play, and avoid fake playback state.
- Failed preview streams now keep the artwork readable and expose a compact retry action in the expanded player.
- Desktop and mobile player states were smoke-tested for overflow after the change.

### Tests Performed

- `npm test -- src/lib/audio/player-status.test.ts src/hooks/usePlayer.test.ts src/lib/audio/seek-accessibility.test.ts src/lib/audio/shuffle.test.ts src/lib/audio/cdn.test.ts` - passed, 27 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/lib/audio/player-status.ts src/lib/audio/player-status.test.ts src/components/player/PlayerBar.tsx src/components/player/CoverWaveform.tsx src/components/player/SimpleAudioEngine.tsx src/hooks/usePlayer.ts` - passed.
- Browser smoke, desktop 1280x900 with a seeded broken preview: player error text visible, expanded player error text visible, `Retry` visible, no horizontal overflow.
- Browser smoke, mobile 390x844 with a seeded missing preview URL: unavailable state visible, Play disabled, no horizontal overflow.

### Remaining Concerns

- Real happy-path playback still needs an authenticated/current fixture track with a reachable preview URL and peaks file.
- Existing catalogue asset CORS errors still appear in unauthenticated/local browser runs for some R2 preview/peaks URLs.
- Full repository lint remains a separate cleanup stream; this pass only linted touched player/audio files.

## 2026-07-25 - Player Background Fetch And Peaks CORS Cleanup

### Skills Used

- `beatstor-product-orchestrator`: continued from the player failure-state gap while preserving the broader cover-art/audio direction.
- `audio-player-engineering`: kept direct media-element playback separate from background cache/warmup fetches.
- `cover-waveform-player`: preserved real peaks when fetch-readable and kept synthetic fallback for unreadable sidecars.
- `qa-and-regression-testing`: ran focused unit tests, TypeScript, lint, and browser smoke checks.

### Area Inspected

- `src/lib/audio/cdn.ts`
- `src/lib/audio/preview-cache.ts`
- `src/lib/audio/visual-peaks.ts`
- `src/components/player/PlayerBar.tsx`
- `src/hooks/useVisualPeaks.ts`

### Changes Made

- Added `canFetchReadableAudio()` to centralize whether a browser `fetch()` path can read an audio/sidecar URL without CORS errors.
- Updated preview-cache prefetching to skip raw public R2 URLs unless they rewrite through a configured CDN/custom host.
- Updated next-track warmup in `PlayerBar` to avoid CORS-reading raw public R2 URLs.
- Updated `loadVisualPeaks()` to rewrite through the configured CDN when available and otherwise skip unreadable raw R2 sidecars.
- Extended `src/lib/audio/cdn.test.ts` and `src/lib/audio/visual-peaks.test.ts` for raw R2 skip behavior and CDN rewrite behavior.

### Problems Discovered

- Real playback uses the media element and can stream direct public R2 URLs, but background `fetch()` prewarm/cache paths were trying to read those bytes and producing CORS console errors.
- Peaks sidecar fetches had the same issue; the UI already had a fallback waveform but still attempted the unreadable fetch first.

### Problems Fixed

- Public store browser smoke no longer reports R2/CORS console errors during idle preview/peaks prefetch behavior.
- Player missing-preview mobile smoke remains clean with the unavailable state visible and Play disabled.
- Real peak sidecars still load when routed through a configured CDN/custom host; raw unreadable R2 sidecars fall back quietly.

### Tests Performed

- `npm test -- src/lib/audio/cdn.test.ts src/lib/audio/visual-peaks.test.ts src/lib/audio/player-status.test.ts src/hooks/usePlayer.test.ts src/lib/audio/seek-accessibility.test.ts src/lib/audio/shuffle.test.ts` - passed, 35 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/lib/audio/cdn.ts src/lib/audio/cdn.test.ts src/lib/audio/preview-cache.ts src/lib/audio/visual-peaks.ts src/lib/audio/visual-peaks.test.ts src/components/player/PlayerBar.tsx src/lib/audio/player-status.ts src/lib/audio/player-status.test.ts` - passed.
- Browser smoke, `/store` desktop 1280x900: no horizontal overflow, 0 console errors, 0 R2/CORS errors.
- Browser smoke, `/store` mobile 390x844 with a seeded missing-preview player state: unavailable state visible, Play disabled, no horizontal overflow, 0 console errors.

### Remaining Concerns

- Full successful playback still needs verification with a reachable current preview URL in an authenticated/local fixture environment.
- The synthetic waveform fallback is intentionally used for raw R2 peaks sidecars without CORS; production should prefer `NEXT_PUBLIC_R2_CDN_URL` with readable CORS headers if real public peaks are required everywhere.
- Full repository lint remains a separate cleanup stream; this pass only linted touched player/audio files.

## 2026-07-25 - Public Store Real Peaks Proxy

### Skills Used

- `audio-player-engineering`: preserved the single global audio engine while improving the data path used by player visuals.
- `cover-waveform-player`: replaced public raw sidecar exposure with a same-origin real-peaks route so expanded cover waveforms can correspond to the beat.
- `database-and-api-architecture`: added a gated public API route that only serves sidecars for store-listed tracks with existing `peaks_url`.
- `qa-and-regression-testing`: ran focused route/helper tests, TypeScript, lint, and browser smoke verification.

### Area Inspected

- `src/lib/store/public-media.ts`
- `src/app/api/store/route.ts`
- `src/app/api/store/[id]/route.ts`
- `src/app/api/store/projects/[id]/route.ts`
- `src/app/api/store/playlists/[id]/route.ts`
- `src/lib/audio/visual-peaks.ts`
- `src/lib/audio/cover-color.ts`

### Changes Made

- Added `publicPeaksUrl()` and updated `redactPublicTrackMedia()` so public store tracks expose `/api/store/peaks/[id]` instead of raw storage `peaks_url` values.
- Added `GET/HEAD/OPTIONS /api/store/peaks/[id]`, which resolves a store-listed track's existing `peaks_url` and streams the JSON sidecar with public cache headers.
- Added tests for public media redaction and the public peaks route, including local-store, missing sidecar, unlisted track, and Supabase query behavior.
- Updated `extractCoverColor()` to skip raw public R2 images that cannot be read by canvas, preventing optional ambient-color extraction from creating console CORS errors.
- Added a cover-color regression test for the raw R2 skip behavior.

### Problems Discovered

- Public store tracks had real `peaks_url` values, but raw public R2 sidecars could not always be read by browser `fetch()` because of CORS.
- The expanded player could load real peaks through a same-origin route, but optional cover-color extraction still tried to canvas-read raw R2 cover art and produced console errors.

### Problems Fixed

- Live `/api/store` now returns proxied same-origin `peaks_url` values for tracks with sidecars while keeping `preview_url` and `wav_url` redacted.
- Live `/api/store/peaks/[id]` returned a real 1000-point peaks JSON sidecar with `content-type: application/json` and `public, s-maxage=3600, stale-while-revalidate=86400`.
- Expanded player browser smoke loaded `Real peaks` via `/api/store/peaks/[id]` with zero console errors.

### Tests Performed

- `npm test -- src/lib/store/public-media.test.ts src/app/api/store/peaks/[id]/route.test.ts src/lib/audio/visual-peaks.test.ts src/lib/audio/cdn.test.ts src/lib/audio/cover-color.test.ts src/lib/audio/player-status.test.ts src/hooks/usePlayer.test.ts` - passed, 29 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/lib/store/public-media.ts src/lib/store/public-media.test.ts src/app/api/store/peaks/[id]/route.ts src/app/api/store/peaks/[id]/route.test.ts src/lib/audio/visual-peaks.ts src/lib/audio/visual-peaks.test.ts src/lib/audio/cdn.ts src/lib/audio/cdn.test.ts src/lib/audio/cover-color.ts src/lib/audio/cover-color.test.ts src/components/player/PlayerBar.tsx` - passed.
- Local contract check: `/api/store` returned a sample track with `peaks_url: /api/store/peaks/5d89fc37-a2dd-45a8-8043-61d8c2d39572`, `preview_url: null`, and `wav_url: null`.
- Local endpoint check: `/api/store/peaks/5d89fc37-a2dd-45a8-8043-61d8c2d39572` returned HTTP 200 and a real peaks JSON body.
- Browser smoke, expanded player with a live store track: `/api/store/peaks/[id]` requested, `Real peaks` visible, no horizontal overflow, 0 console errors.

### Remaining Concerns

- Public real peaks now work for store-listed tracks with an existing sidecar; tracks without `peaks_url` still need the Analyze/backfill flow before their waveform can correspond to the beat.
- Share/project-delivery surfaces may still expose raw `peaks_url` values and should be audited separately if the same CORS-free real-peaks behavior is required there.
- Full repository lint remains a separate cleanup stream; this pass only linted touched player/audio/store files.

## 2026-07-25 - Tokenized Share Real Peaks Proxy

### Skills Used

- `audio-player-engineering`: preserved the existing shared/global playback architecture and changed only the visual sidecar data path.
- `cover-waveform-player`: made tokenized share waveforms eligible for real peaks instead of raw-storage or synthetic-only fallbacks.
- `database-and-api-architecture`: added a signed share media route that validates token, expiry/revocation, and track inclusion before streaming a sidecar.
- `qa-and-regression-testing`: added focused route/helper tests plus TypeScript and targeted lint verification.

### Area Inspected

- `src/lib/share-media-token.ts`
- `src/app/api/share/[token]/preview/[trackId]/route.ts`
- `src/app/api/share/[token]/route.ts`
- `src/app/api/projects/share/[token]/route.ts`
- `src/components/share/PublicPlayer.tsx`
- `src/components/share/ShareWaveformVinyl.tsx`
- `src/app/projects/share/[token]/page.tsx`

### Changes Made

- Added `signedSharePeaksUrl()` to produce short-lived signed URLs for tokenized peaks sidecars.
- Added `GET/HEAD/OPTIONS /api/share/[token]/peaks/[trackId]`.
- The new peaks route reuses the existing share media grant validation and checks project shares, flat share links, and paid project access links before serving peaks.
- Updated flat share responses so tracks with `peaks_url` expose `/api/share/[token]/peaks/[trackId]?expires=...&sig=...`.
- Updated project share responses so project-share tracks expose the same signed peaks URL when a sidecar exists.
- Added route tests for invalid grants, flat-share inclusion, missing sidecars, and excluded tracks.
- Added share response coverage proving shared tracks now receive signed preview and signed peaks URLs.

### Problems Discovered

- Tokenized share responses previously carried raw `peaks_url` values, so share waveform visuals could run into the same unreadable-storage CORS behavior fixed for `/store`.
- There was no separate signed sidecar route for peaks even though preview audio already had a token-aware signed route.
- The share route test had one legacy explicit-`any` lint issue once the file was included in focused lint.

### Problems Fixed

- Share and project-share track payloads now expose token-scoped same-origin peaks URLs without exposing raw sidecar storage URLs.
- The peaks route refuses invalid grants, revoked/expired links, missing sidecars, and tracks outside the token's permitted set.
- The share route test now passes focused ESLint without explicit `any`.

### Tests Performed

- `npm test -- src/lib/share-media-token.test.ts src/app/api/share/[token]/peaks/[trackId]/route.test.ts src/app/api/share/[token]/route.test.ts src/lib/audio/visual-peaks.test.ts src/lib/audio/cdn.test.ts src/hooks/usePlayer.test.ts` - passed, 27 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/lib/share-media-token.ts src/lib/share-media-token.test.ts src/app/api/share/[token]/peaks/[trackId]/route.ts src/app/api/share/[token]/peaks/[trackId]/route.test.ts src/app/api/share/[token]/route.ts src/app/api/share/[token]/route.test.ts src/app/api/projects/share/[token]/route.ts src/lib/audio/visual-peaks.ts src/lib/audio/cdn.ts` - passed.

### Remaining Concerns

- No local existing share token had a track with `peaks_url`, so live browser smoke for a tokenized real-peaks share page was not run in this pass.
- Paid project delivery routes still pass `peaks_url` through their own access payloads and may need a separate access-token peaks route if real sidecars are required there too.
- Tracks without `peaks_url` still depend on the Analyze/backfill flow before any surface can render real beat-corresponding waveform data.

## 2026-07-25 - Paid Project Access Real Peaks Proxy

### Skills Used

- `audio-player-engineering`: preserved the global player path used by project delivery pages and changed only the sidecar URL contract.
- `cover-waveform-player`: made purchased project bundle tracks eligible for real waveform peaks in the expanded player.
- `database-and-api-architecture`: added a token-gated project-access peaks route with access expiry and project-track membership checks.
- `qa-and-regression-testing`: added focused route tests plus TypeScript and targeted lint verification.

### Area Inspected

- `src/app/api/store/projects/access/[token]/route.ts`
- `src/app/api/store/projects/access/[token]/download/route.ts`
- `src/app/store/projects/access/[token]/page.tsx`
- `src/hooks/usePlayer.ts`
- `src/lib/audio/visual-peaks.ts`

### Changes Made

- Updated project access payloads so tracks with `peaks_url` expose `/api/store/projects/access/[token]/peaks?track_id=[id]` instead of raw sidecar storage URLs.
- Added `GET/HEAD/OPTIONS /api/store/projects/access/[token]/peaks`.
- The new route resolves the `project_access_links` token, rejects expired/unknown tokens, verifies the requested track belongs to the purchased project, and streams the existing peaks sidecar with private cache headers.
- Extended project access route tests to assert token-gated peaks URLs in the returned track payload.
- Added route tests for valid access, missing `track_id`, expired access, out-of-project tracks, and missing sidecars.

### Problems Discovered

- Paid project delivery payloads already token-gated MP3/WAV download URLs, but raw `peaks_url` values still passed through to the player.
- Local `data/db.json` had no `project_access_links` rows, so live route/browser smoke for a paid access token could not be run without mutating seed data.

### Problems Fixed

- Purchased project access tracks now use a token-scoped same-origin peaks URL whenever a sidecar exists.
- The peaks endpoint refuses expired tokens, unknown tokens, missing track ids, out-of-project tracks, and tracks without sidecars.

### Tests Performed

- `npm test -- src/app/api/store/projects/access/[token]/route.test.ts src/app/api/store/projects/access/[token]/peaks/route.test.ts src/lib/audio/visual-peaks.test.ts src/lib/audio/cdn.test.ts src/hooks/usePlayer.test.ts` - passed, 27 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/api/store/projects/access/[token]/route.ts src/app/api/store/projects/access/[token]/route.test.ts src/app/api/store/projects/access/[token]/peaks/route.ts src/app/api/store/projects/access/[token]/peaks/route.test.ts src/lib/audio/visual-peaks.ts src/lib/audio/cdn.ts` - passed.

### Remaining Concerns

- Live browser smoke for `/store/projects/access/[token]` real peaks still needs a real or seeded `project_access_links` row with a track that has `peaks_url`.
- Tracks without `peaks_url` still depend on Analyze/backfill before the delivery player can render real beat-corresponding waveform data.
- Full repository lint remains a separate cleanup stream; this pass only linted touched access/player-audio files.

## 2026-07-25 - Store Editor Missing Waveform Attention

### Skills Used

- `beatstor-product-orchestrator`: continued from the real-waveform delivery work and picked the next producer-facing gap.
- `cover-waveform-player`: focused on making missing waveform sidecars visible before buyers see synthetic waveforms.
- `producer-dashboard`: improved the Store Editor operational checklist for listed beats.
- `qa-and-regression-testing`: ran focused route tests, TypeScript, targeted lint, and auth-gated browser inspection.

### Area Inspected

- `src/app/(dashboard)/store-editor/page.tsx`
- `src/app/api/tracks/store-summary/route.ts`
- `src/app/api/tracks/store-summary/route.test.ts`
- `src/app/api/tracks/peaks/backfill-all/route.ts`

### Changes Made

- Added `peaks_url` to the `/api/tracks/store-summary` owned track query and local fallback mapping.
- Added a `missingPeaks` bucket to the store-summary `issues` contract for listed tracks without waveform sidecars.
- Extended store-summary tests to cover `missingPeaks`.
- Added `peaks_url` to Store Editor `TrackRow` mapping so local fallback issue counts can detect missing sidecars from loaded rows.
- Updated the Store Editor Needs Attention panel to show listed beats that need real waveforms.
- The missing-waveform issue opens the Waveforms section directly instead of linking to an individual library track.
- Updated the Waveforms section badge to show `N missing` or `all ready`.
- Updated the waveform backfill button to refresh the store summary and track page after a successful run.

### Problems Discovered

- Store Editor already had a batch waveform backfill tool, but missing sidecars were not surfaced in the main listing checklist.
- `/api/tracks/store-summary` did not select or summarize `peaks_url`, so the dashboard could not cheaply tell whether listed beats had real waveform data.
- The Store Editor page remains auth-gated in local browser smoke and redirects unauthenticated requests to `/login?next=/store-editor`.
- Targeted lint on the full Store Editor page exposes broad pre-existing page debt beyond this pass.

### Problems Fixed

- Listed beats without `peaks_url` now appear in Store Editor's Needs Attention panel.
- The Waveforms section now communicates whether there are missing waveform sidecars.
- After batch regeneration, Store Editor refreshes the summary/list so the missing count can clear without a manual reload.
- The touched store-summary route lint slice no longer has loose local-fallback `any` casts.

### Tests Performed

- `npm test -- src/app/api/tracks/store-summary/route.test.ts src/app/api/tracks/peaks/backfill-all/route.test.ts src/lib/audio/visual-peaks.test.ts src/lib/audio/cdn.test.ts` - passed, 17 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/api/tracks/store-summary/route.ts src/app/api/tracks/store-summary/route.test.ts src/app/api/tracks/peaks/backfill-all/route.ts src/lib/audio/visual-peaks.ts src/lib/audio/cdn.ts` - passed.
- Browser inspection of `/store-editor` confirmed the route redirects to `/login?next=/store-editor` without an authenticated dashboard session, with 0 console errors and no horizontal overflow on the login shell.
- `npx eslint src/app/(dashboard)/store-editor/page.tsx ...` still fails on broad pre-existing Store Editor lint debt: explicit `any` casts, raw `<img>` warnings, HTML anchor route links, one unused import, and one unused expression.

### Remaining Concerns

- Authenticated browser verification is still needed to visually confirm the new Needs Attention row and Waveforms badge inside Store Editor.
- Batch backfill remains synchronous and owner-only; very large catalogues may eventually need a queued/background job.
- Tracks without readable source audio can still fail backfill and remain synthetic until the underlying audio is fixed.

## 2026-07-25 - Store Editor Attention Issue Helper

### Skills Used

- `producer-dashboard`: moved listed-beat readiness logic out of inline JSX so dashboard behavior is easier to test and maintain.
- `cover-waveform-player`: kept missing real waveform sidecars as a first-class producer-facing issue.
- `qa-and-regression-testing`: added focused unit tests and reran the store-summary/backfill/audio slice.
- `beatstor-product-orchestrator`: continued the real-waveform readiness work without broadening into unrelated Store Editor cleanup.

### Area Inspected

- `src/app/(dashboard)/store-editor/page.tsx`
- `src/lib/store-editor/attention-issues.ts`
- `src/app/api/tracks/store-summary/route.ts`

### Changes Made

- Added `src/lib/store-editor/attention-issues.ts` for deriving Store Editor Needs Attention rows from loaded tracks, optional API summary counts, and the current price-readiness callback.
- Added tests covering missing waveform sidecars, combined library/waveform issues, and API-summary fallback behavior.
- Updated Store Editor to use the helper instead of duplicating issue math inside the JSX closure.

### Problems Discovered

- The new missing-waveform issue behavior was previously only covered through route tests and inline UI code, leaving no focused test for the dashboard decision logic.
- Store Editor still carries broad pre-existing lint debt when linted as a whole file; this pass avoided expanding into that cleanup stream.

### Problems Fixed

- Missing waveform sidecar attention logic is now pure and covered by unit tests.
- Store Editor still renders the same issue rows, but the calculation is centralized for future readiness checks.

### Tests Performed

- `npm test -- src/lib/store-editor/attention-issues.test.ts src/app/api/tracks/store-summary/route.test.ts src/app/api/tracks/peaks/backfill-all/route.test.ts src/lib/audio/visual-peaks.test.ts src/lib/audio/cdn.test.ts` - passed, 20 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/lib/store-editor/attention-issues.ts src/lib/store-editor/attention-issues.test.ts src/app/api/tracks/store-summary/route.ts src/app/api/tracks/store-summary/route.test.ts src/app/api/tracks/peaks/backfill-all/route.ts src/lib/audio/visual-peaks.ts src/lib/audio/cdn.ts` - passed.

### Remaining Concerns

- Authenticated browser verification is still needed for the Store Editor Needs Attention row and Waveforms badge.
- Full Store Editor page lint remains a broader cleanup task with many pre-existing errors unrelated to the helper extraction.

## 2026-07-25 - Project Export Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the owner-gated project export manifest aligned with the prompt's project workflow and downloadable bundle requirements.
- `antigravity-testing-release`: ran focused route lint, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/projects/[id]/export/route.ts`

### Changes Made

- Added route-local contracts for project rows, project-track junction rows, exportable track rows, and stem URL rows.
- Replaced explicit `any` casts in ordered project-track extraction, stem lookup construction, track sorting, file iteration, and stem URL field access.
- Preserved same-origin `/api/audio` proxy download URL construction for masters and stems.

### Problems Discovered

- The project export route had six explicit-`any` lint errors across Supabase row handling and export manifest shaping.
- There is no direct `src/app/api/projects/[id]/export/route.test.ts` in the current tree.

### Problems Fixed

- `src/app/api/projects/[id]/export/route.ts` now passes focused ESLint with zero errors and zero warnings.
- The route remains ownership-gated, Supabase-required, ordered by project-track position, and returns downloadable master/stem manifest entries without server-side ZIP assembly.

### Tests Performed

- `npx eslint 'src/app/api/projects/[id]/export/route.ts' --format json --output-file /tmp/antigravity-project-export-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "projects/.*/export|project export|export\\(" src -g '*test*'` - found no direct project export route test.
- `npm run build` - passed under escalation; Turbopack reported 14 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 365 errors and 135 warnings across 138 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, track announce, sales resend, store account routes, store share card, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/projects/[id]/export` is missing; this pass used focused lint, typecheck, and production build coverage.

## 2026-07-25 - Sales Resend Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the producer-side resend delivery action aligned with the prompt's sales dashboard, track license delivery, and project bundle access flows.
- `antigravity-testing-release`: ran focused route lint, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/sales/resend/route.ts`

### Changes Made

- Added route-local contracts for resend request bodies, project access link rows, joined project profile rows, and license purchase rows.
- Replaced explicit `any` casts in project access ownership checks, project access URL construction, buyer email sends, project logging, track license download URL construction, and buyer email sends.
- Added a small normalizer for Supabase joined `projects!inner` rows, which may be returned as a single object or array depending on inference.

### Problems Discovered

- The sales resend route had six explicit-`any` lint errors across project and track delivery resend shaping.
- There is no direct `src/app/api/sales/resend/route.test.ts` in the current tree.
- TypeScript inferred the joined `projects!inner(user_id, name)` relation as an array shape, requiring local normalization before ownership checks.

### Problems Fixed

- `src/app/api/sales/resend/route.ts` now passes focused ESLint with zero errors and zero warnings.
- The producer-only resend flow remains auth-gated, verifies project ownership through joined project rows, preserves track purchase seller scoping, and reuses the same buyer-facing project access/download URLs.

### Tests Performed

- `npx eslint 'src/app/api/sales/resend/route.ts' --format json --output-file /tmp/antigravity-sales-resend-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed after normalizing the joined project relation.
- `rg -n "sales/resend|delivery resent|resend failed|project delivery resent" src -g '*test*'` - found no direct sales resend route test.
- `npm run build` - passed under escalation; Turbopack reported 16 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 359 errors and 135 warnings across 137 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, track announce, store account routes, store share card, store project detail, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/sales/resend` is missing; this pass used focused lint, typecheck, and production build coverage.

## 2026-07-25 - Store Account Routes Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the buyer library/account routes aligned with the prompt's no-account checkout, email identity, track license delivery, and project bundle access flows.
- `antigravity-testing-release`: ran focused route lint, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/store/account/[token]/route.ts`
- `src/app/api/store/account/me/route.ts`

### Changes Made

- Added route-local contracts for license purchase rows, track title rows, project access rows, and project summary rows in both account routes.
- Replaced explicit `any` casts in purchase line-item parsing, track title batch loading, track license shaping, project id extraction, project summary loading, and project bundle shaping.
- Added a narrow non-empty string guard so track and project id sets are typed before Supabase `.in(...)` calls.

### Problems Discovered

- The token and signed-in store account routes each had six explicit-`any` lint errors in the duplicated buyer-library response shaping.
- There are no direct route tests for `/api/store/account/[token]` or `/api/store/account/me` in the current tree.

### Problems Fixed

- `src/app/api/store/account/[token]/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/store/account/me/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Both buyer account routes still return the same unified `track_licenses` and `project_bundles` shapes with download URLs and resolved titles/project summaries.

### Tests Performed

- `npx eslint 'src/app/api/store/account/[token]/route.ts' 'src/app/api/store/account/me/route.ts' --format json --output-file /tmp/antigravity-store-account-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "store/account|track_licenses|project_bundles|buyer account" src -g '*test*'` - found no direct store account route tests.
- `npm run build` - passed under escalation; Turbopack reported 12 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 347 errors and 135 warnings across 135 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, track announce, store share card, store project detail, project analytics, contacts tags, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for the buyer account routes is missing; this pass used focused lint, typecheck, and production build coverage.

## 2026-07-25 - Store Share Card Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept public social share-card generation aligned with the prompt's storefront sharing and buyer-facing discovery loops.
- `antigravity-testing-release`: ran focused route lint, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/store/share-card/route.tsx`

### Changes Made

- Added route-local contracts for share-card track rows and creator profile rows.
- Replaced explicit `any` casts in track title/cover/seller extraction and profile display name/accent/style lookup.
- Preserved the existing generated image templates, card style fallback, accent normalization, and story/OG format selection.

### Problems Discovered

- The store share-card route had six explicit-`any` lint errors in Supabase track/profile row handling.
- There is no direct `src/app/api/store/share-card/route.test.tsx` in the current tree.

### Problems Fixed

- `src/app/api/store/share-card/route.tsx` now passes focused ESLint with zero errors and zero warnings.
- Public share-card generation still falls back to default title, producer, accent, and minimal style when Supabase data is missing or unavailable.

### Tests Performed

- `npx eslint 'src/app/api/store/share-card/route.tsx' --format json --output-file /tmp/antigravity-store-share-card-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "share-card|ImageResponse|Just licensed|Now playing" src -g '*test*'` - found no direct share-card route tests.
- `npm run build` - passed under escalation; Turbopack reported 12 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 341 errors and 135 warnings across 134 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, track announce, store project detail, project analytics, contacts tags, playlist folders, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/store/share-card` is missing; this pass used focused lint, typecheck, and production build coverage.

## 2026-07-25 - Store Project Detail Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the public project bundle detail API aligned with the prompt's `/store/projects/[id]` buying flow and project storefront listing behavior.
- `antigravity-testing-release`: ran focused route lint, direct route tests, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/store/projects/[id]/route.ts`
- `src/app/api/store/projects/[id]/route.test.ts`
- `src/lib/store/public-media.ts`

### Changes Made

- Added route-local contracts for public project rows, project-track junction rows, public project track rows, and creator profile rows.
- Replaced explicit `any` casts in seller lookup, track map construction, track row iteration, creator profile shaping, and safe project response shaping.
- Converted the mutable `trackMap` binding to `const` and replaced the unused destructured `user_id` omission with explicit public project fields.

### Problems Discovered

- The store project detail route had five explicit-`any` lint errors, one `prefer-const` error, and one unused variable warning around public response shaping.
- Supabase string-select inference required the track row cast to pass through `unknown` before local route row typing.

### Problems Fixed

- `src/app/api/store/projects/[id]/route.ts` now passes focused ESLint with zero errors and zero warnings.
- The public endpoint still 404s when Supabase is unavailable or the project is not `store_featured`, preserves junction-position track ordering, strips `user_id`, sanitizes public media URLs, and sets the CDN cache header.

### Tests Performed

- `npx eslint 'src/app/api/store/projects/[id]/route.ts' --format json --output-file /tmp/antigravity-store-project-detail-eslint.json` - passed with 0 errors and 0 warnings.
- `npm test -- 'src/app/api/store/projects/[id]/route.test.ts'` - passed, 1 file and 3 tests.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed under escalation; Turbopack reported 13 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 336 errors and 134 warnings across 133 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, track announce, project analytics, contacts tags, playlist folders/tags, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Project Analytics Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the owner-gated project analytics API aligned with the prompt's project workflow and producer visibility into plays, sales, and gross revenue.
- `antigravity-testing-release`: ran focused route lint, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/analytics/projects/[id]/route.ts`

### Changes Made

- Added route-local contracts for amount rows, count results, and Supabase row-list results.
- Replaced explicit `any` casts in track sale rows, bundle sale rows, gross aggregation, and play-count extraction.
- Preserved the existing ownership gate, Supabase fallback, sales counting, gross rounding, and best-effort storefront play count behavior.

### Problems Discovered

- The project analytics route had five explicit-`any` lint errors around Supabase result handling and amount aggregation.
- There is no direct `src/app/api/analytics/projects/[id]/route.test.ts` in the current tree.

### Problems Fixed

- `src/app/api/analytics/projects/[id]/route.ts` now passes focused ESLint with zero errors and zero warnings.
- The route still returns `{ plays, sales, gross_usd }` for the ProjectAnalyticsPanel while preserving current track-sale counting semantics.

### Tests Performed

- `npx eslint 'src/app/api/analytics/projects/[id]/route.ts' --format json --output-file /tmp/antigravity-project-analytics-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "analytics/projects|ProjectAnalyticsPanel|gross_usd|project analytics" src -g '*test*'` - found no direct project analytics route tests.
- `npm run build` - passed under escalation; Turbopack reported 10 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 331 errors and 134 warnings across 132 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, track announce, contacts tags, playlist folders/tags, project share comments, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/analytics/projects/[id]` is missing; this pass used focused lint, typecheck, and production build coverage.

## 2026-07-25 - Contact And Playlist Tag Routes Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept contact and playlist organization APIs aligned with the prompt's CRM and curated outreach playlist workflows.
- `antigravity-testing-release`: ran focused route lint, nearby tag-route tests, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/contacts/[id]/tags/route.ts`
- `src/app/api/playlists/[id]/tags/route.ts`
- `src/app/api/tracks/[id]/tags/route.test.ts`

### Changes Made

- Added route-local contracts for contact tag rows and playlist tag rows.
- Replaced explicit `any` casts in local-store GET, POST duplicate detection, and DELETE lookup paths for both routes.
- Guarded local fallback deletion on the presence of a stored row id before calling `deleteRow`.

### Problems Discovered

- The contact tag route had five explicit-`any` lint errors in local-store fallback handling.
- The playlist tag route had five explicit-`any` lint errors in matching local-store fallback handling.
- There are no direct contact-tag or playlist-tag route tests in the current tree.

### Problems Fixed

- `src/app/api/contacts/[id]/tags/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/playlists/[id]/tags/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Supabase ownership checks, tag validation schemas, upsert behavior, and local fallback success responses are preserved.

### Tests Performed

- `npx eslint 'src/app/api/contacts/[id]/tags/route.ts' 'src/app/api/playlists/[id]/tags/route.ts' --format json --output-file /tmp/antigravity-contact-playlist-tags-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/tracks/[id]/tags/route.test.ts'` - passed, 1 file and 8 nearby tag-route tests.
- `npm run build` - passed under escalation; Turbopack reported 7 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 321 errors and 134 warnings across 130 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, track announce, playlist folders, project share comments, track heatmap, words route, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for contact and playlist tag routes is missing; this pass used focused lint, typecheck, production build, and nearby track-tag route coverage.

## 2026-07-25 - Playlist Folders Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept playlist folder membership aligned with the prompt's curated playlist organization and outreach workflows.
- `antigravity-testing-release`: ran focused route lint, nearby tag-route tests, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/playlists/[id]/folders/route.ts`
- `src/app/api/tracks/[id]/tags/route.test.ts`

### Changes Made

- Added route-local contracts for playlist folder item rows and owned playlist folder rows.
- Replaced explicit `any` casts in Supabase folder id extraction, local-store GET filtering, owned-folder validation, and local fallback delete handling.
- Guarded local fallback deletes so `deleteRow` only receives stored rows with an id.

### Problems Discovered

- The playlist folders route had five explicit-`any` lint errors across folder membership reads, owned-folder validation, and local fallback replacement.
- There is no direct `src/app/api/playlists/[id]/folders/route.test.ts` in the current tree.

### Problems Fixed

- `src/app/api/playlists/[id]/folders/route.ts` now passes focused ESLint with zero errors and zero warnings.
- The route still returns current `folder_ids`, validates ownership of requested folders before replacing Supabase memberships, clears/reinserts playlist folder items, and preserves local fallback replacement behavior.

### Tests Performed

- `npx eslint 'src/app/api/playlists/[id]/folders/route.ts' --format json --output-file /tmp/antigravity-playlist-folders-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "playlist_folder|project_folder|folder_ids|FoldersSet" src -g '*test*'` - found no direct playlist folder route tests.
- `npm test -- 'src/app/api/tracks/[id]/tags/route.test.ts'` - passed, 1 file and 8 nearby tag-route tests.
- `npm run build` - passed under escalation; Turbopack reported 19 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 316 errors and 134 warnings across 129 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, track announce, and several small API/UI files.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for `/api/playlists/[id]/folders` is missing; this pass used focused lint, typecheck, production build, and nearby tag-route coverage.

## 2026-07-25 - Track Announce And Project Share Comments Typing Cleanup

### Skills Used

- `skill-creator`: confirmed the workspace skill structure and validation principles remain aligned with the user's original skills request.
- `beatstor-product-orchestrator`: kept the pass aligned with producer drop announcements and token-gated project feedback from the full Beatstor prompt.
- `antigravity-testing-release`: ran focused route lint, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/tracks/[id]/announce/route.ts`
- `src/app/api/projects/share/[token]/comments/route.ts`
- `src/app/projects/share/[token]/page.tsx`
- `src/components/projects/ProjectCommentsPanel.tsx`

### Changes Made

- Removed an unused `slugify` import from the track announcement route.
- Added route-local row contracts for announcement tracks, follower emails, and creator profile names.
- Replaced explicit `any` casts in announcement store-listed checks, duplicate-send checks, follower email collection, profile-name lookup, and title/cover extraction.
- Added local-store row contracts for project share comments and replaced explicit `any` casts in fallback share/comment reads.
- Converted project share comment catch blocks to `unknown` and returned safe `errorMessage(...)` responses.

### Problems Discovered

- The track announcement route had six explicit-`any` lint errors and one unused import warning in its Supabase response handling.
- The project share comments route had five explicit-`any` lint errors across local fallback reads and catch blocks.
- There are no direct route tests for `/api/tracks/[id]/announce` or `/api/projects/share/[token]/comments` in the current tree.

### Problems Fixed

- `src/app/api/tracks/[id]/announce/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/projects/share/[token]/comments/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Drop announcement behavior still requires ownership, refuses unlisted tracks, honors `drop_notified_at` unless forced, marks before best-effort email fanout, and returns follower/notified counts.
- Project share comments still list token-visible comments, preserve local fallback behavior, validate comment payload basics, enforce viewer read-only links, and preserve region-pinned comment bounds.

### Tests Performed

- `npx eslint 'src/app/api/tracks/[id]/announce/route.ts' --format json --output-file /tmp/antigravity-track-announce-eslint.json` - passed with 0 errors and 0 warnings.
- `npx eslint 'src/app/api/projects/share/[token]/comments/route.ts' --format json --output-file /tmp/antigravity-project-share-comments-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed after each route cleanup.
- `rg -n "announce|drops|track announce|announced_at" src -g '*test*'` - found no direct announcement route tests.
- `rg -n "projects/share/.*/comments|project share comments|region_start|region_end" src -g '*test*'` - found no direct project share comments route tests.
- `npm run build` - passed under escalation after both route cleanups; final run reported 8 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 303 errors and 133 warnings across 125 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, track heatmap, words route, and store share page.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for drop announcements and project share comments is missing; this pass used focused lint, typecheck, production build, and source-level caller inspection.

## 2026-07-25 - Heatmap And Words Route Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the pass aligned with prompt requirements for share/listener feedback heatmaps and studio lyric-writing tools.
- `antigravity-testing-release`: ran focused route lint, TypeScript, production build, direct test discovery, and full-lint recount.

### Area Inspected

- `src/app/api/tracks/[id]/heatmap/route.ts`
- `src/app/api/words/route.ts`
- `src/lib/local-store.ts`

### Changes Made

- Added `play_head_pings` to the local-store schema so the heatmap route no longer has to cast the fallback table name.
- Added a route-local `PlayHeadPingRow` contract and replaced explicit `any` casts in local heatmap reads and writes.
- Converted heatmap catch blocks to `unknown` and returned safe `errorMessage(...)` responses.
- Added typed Dictionary API response interfaces for phonetics, meanings, definitions, and entries in `/api/words`.
- Replaced explicit `any` casts in definition shaping and converted `/api/words` error handling to `unknown`.

### Problems Discovered

- The heatmap route had five explicit-`any` lint errors around the local fallback table and catch blocks.
- The words route had five explicit-`any` lint errors around external Dictionary API response shaping and catch handling.
- `play_head_pings` was used by local fallback code but was absent from the local-store table schema.
- There are no direct tests for `/api/tracks/[id]/heatmap` or `/api/words` in the current tree.

### Problems Fixed

- `src/app/api/tracks/[id]/heatmap/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/words/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/lib/local-store.ts` now passes focused ESLint with zero errors and zero warnings.
- Heatmap behavior still owner-gates Supabase reads, records public play-head pings, and preserves local fallback pings for offline/demo mode.
- Word lookup behavior still supports rhymes, near-rhymes, synonyms, antonyms, related words, syllables, and dictionary definitions.

### Tests Performed

- `npx eslint 'src/app/api/tracks/[id]/heatmap/route.ts' 'src/app/api/words/route.ts' 'src/lib/local-store.ts' --format json --output-file /tmp/antigravity-heatmap-words-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "heatmap|/api/words|words/route|track.*heatmap" src -g '*test*'` - found no direct route tests.
- `npm run build` - passed under escalation; final run reported 16 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 290 errors and 133 warnings across 122 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, store share page, ContactsStatsBar, legacy share page, and share modals.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct route coverage for heatmap and word lookup behavior is missing; this pass used focused lint, typecheck, production build, and test discovery.

## 2026-07-25 - Store Share And CRM Stats UI Lint Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the pass aligned with public beat sharing and producer CRM visibility from the full product prompt.
- `antigravity-testing-release`: ran focused UI lint, TypeScript, production build, direct test discovery, and full-lint recount.

### Area Inspected

- `src/app/store/[id]/share/page.tsx`
- `src/components/crm/ContactsStatsBar.tsx`

### Changes Made

- Added local capture-stream interfaces for the vertical store share recorder path.
- Replaced explicit `any` casts in MediaRecorder feature detection, canvas stream capture, and audio stream capture.
- Escaped the loading-error copy on the public share preview page.
- Moved the CRM `Metric` renderer outside `ContactsStatsBar` so React does not recreate a component during render.
- Removed the Popover trigger ref cast in `ContactsStatsBar`.

### Problems Discovered

- The public vertical share page had four explicit-`any` lint errors in browser recording capability checks and one unescaped apostrophe lint error.
- The CRM stats bar triggered four React static-component errors because `Metric` was defined inside render, plus one explicit-`any` ref cast.
- There are no direct tests for the vertical share page or `ContactsStatsBar` in the current tree.

### Problems Fixed

- `src/app/store/[id]/share/page.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/crm/ContactsStatsBar.tsx` now passes focused ESLint with zero errors and zero warnings.
- The share preview still supports copy-link, playback, vertical canvas recording where supported, and screen-record fallback copy.
- The CRM stats bar still renders compact totals, response rate, and the pipeline Popover without creating a component during render.

### Tests Performed

- `npx eslint 'src/app/store/[id]/share/page.tsx' 'src/components/crm/ContactsStatsBar.tsx' --format json --output-file /tmp/antigravity-store-share-crm-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "Store.*Share|store/.*/share|ContactsStatsBar|contacts stats" src -g '*test*'` - found no direct tests for the touched UI surfaces.
- `npm run build` - passed under escalation; final run reported 14 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 276 errors and 133 warnings across 120 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, legacy share page, share modals, store producer route, and contact/sales API routes.
- Turbopack NFT warnings remain documented but not eliminated.
- Direct tests for the vertical share recorder surface and compact CRM stats bar are missing; this pass used focused lint, typecheck, production build, and test discovery.

## 2026-07-25 - Legacy Share UI And Share Modal Lint Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the pass aligned with the tokenized share-link variants, recipient workflows, and producer share-link management from the full prompt.
- `antigravity-testing-release`: ran focused share UI lint, TypeScript, production build, direct route-test discovery, and full-lint recount.

### Area Inspected

- `src/app/share/[token]/page.tsx`
- `src/components/share/ContentShareModal.tsx`
- `src/components/share/ProjectShareModal.tsx`
- `src/app/api/share/[token]/route.test.ts`
- `src/app/api/share/[token]/download/route.test.ts`
- `src/app/api/share/[token]/peaks/[trackId]/route.test.ts`

### Changes Made

- Added typed legacy share and creator shapes for the older `/share/[token]` page.
- Removed the unused stems state from the legacy share page.
- Preserved the existing direct-audio fallback volume/mute dependencies and verified the hook warning no longer appears in the current focused lint run.
- Converted share modal refresh functions to `useCallback` and updated their effects to depend on the stable callbacks.
- Added typed error helpers for content and project share modals, replacing explicit `any` catch blocks and untyped JSON error extraction.

### Problems Discovered

- The legacy share page had explicit-`any` lint errors around share, creator, stems, and licensing creator props, plus stale warnings in the prior full report.
- The content and project share modals had explicit-`any` catch blocks and hook dependency warnings around `fetchShares`.
- Focused lint still reports image optimization warnings for `<img>` cover-art rendering on the touched share UI surfaces.

### Problems Fixed

- `src/app/share/[token]/page.tsx` now passes focused ESLint with zero errors; three existing image warnings remain.
- `src/components/share/ContentShareModal.tsx` now passes focused ESLint with zero errors; one existing image warning remains.
- `src/components/share/ProjectShareModal.tsx` now passes focused ESLint with zero errors; one existing image warning remains.
- The legacy share page still loads token-gated tracks, supports password unlock, purchase-session persistence, variant rendering, heatmap pings, WaveSurfer playback, direct-audio fallback, downloads, and legacy license info.
- The share modals still generate, copy, revoke, invite, and toggle download permissions for project/content share links.

### Tests Performed

- `npx eslint 'src/app/share/[token]/page.tsx' 'src/components/share/ContentShareModal.tsx' 'src/components/share/ProjectShareModal.tsx' --format json --output-file /tmp/antigravity-share-ui-eslint.json` - passed with 0 errors and 5 image warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "ContentShareModal|ProjectShareModal|share/\\[token\\]|recipient_kind|sales_enabled" src -g '*test*'` - found direct route tests for `/api/share/[token]`, `/api/share/[token]/download`, and `/api/share/[token]/peaks/[trackId]`, but no direct component tests for the touched UI.
- `npm run build` - passed under escalation; final run reported 17 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 264 errors and 130 warnings across 120 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, store producer route, contact/sales API routes, search route, store offer route, and track versions route.
- Image optimization warnings remain on the touched share UI surfaces; replacing those `<img>` tags with `next/image` should be handled as a separate media-loading pass because the sources can be remote cover-art URLs.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Producer Profile Contacts And Sales API Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the pass aligned with the public producer page, CRM contact management, bulk tagging, sales feed, and stems delivery workflows from the full product prompt.
- `antigravity-testing-release`: ran focused API lint, direct sales route tests, TypeScript, production build, and full-lint recount.

### Area Inspected

- `src/app/api/store/producer/[slug]/route.ts`
- `src/app/api/contacts/route.ts`
- `src/app/api/contacts/tags/bulk/route.ts`
- `src/app/api/sales/deliver-stems/route.ts`
- `src/app/api/sales/route.ts`
- `src/app/api/sales/route.test.ts`

### Changes Made

- Added typed creator and public-track row contracts to the public producer profile route.
- Removed a no-op track `user_id` destructure from the producer profile response path; `TRACK_FIELDS` does not select `user_id`.
- Replaced explicit `any` casts in contact tag attachment, local contact batch patching, and bulk tag add/remove fallback handling.
- Guarded local bulk tag deletion so `deleteRow` only receives rows with a local id.
- Added a typed purchase row for producer-triggered stems delivery and replaced explicit purchase casts.
- Added typed license purchase and project access-link rows for the sales feed and replaced explicit casts in track id aggregation and sales normalization.

### Problems Discovered

- The public producer route had loose Supabase row casts, a `prefer-const` issue, and an unused destructured `user_id` from a select that does not include that field.
- Contacts and contact bulk-tags routes had explicit-`any` casts in Supabase/local tag handling and local batch updates.
- Sales routes had explicit-`any` casts around purchase ownership, buyer delivery fields, line item fallback, project access links, and normalized sales rows.

### Problems Fixed

- `src/app/api/store/producer/[slug]/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/contacts/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/contacts/tags/bulk/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/sales/deliver-stems/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/sales/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Public producer responses still resolve exact/backfilled slugs, return store-listed tracks with public media redaction, and set CDN cache headers.
- Contacts still return tag-enriched rows, create contacts, and batch-patch owner-scoped rows.
- Bulk tags still add/remove tags across owner-scoped contacts.
- Sales feed and stems delivery behavior remain aligned with producer sales and fulfillment workflows.

### Tests Performed

- `npx eslint 'src/app/api/store/producer/[slug]/route.ts' 'src/app/api/contacts/route.ts' 'src/app/api/contacts/tags/bulk/route.ts' 'src/app/api/sales/deliver-stems/route.ts' 'src/app/api/sales/route.ts' --format json --output-file /tmp/antigravity-api-batch-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/sales/route.test.ts'` - passed, 1 file and 5 tests.
- `rg -n "api/(contacts|sales)|contacts/tags/bulk|deliver-stems|store/producer" src -g '*test*'` - found direct `/api/sales` route coverage; no direct tests for contacts, bulk tags, stems delivery, or producer profile route in the current tree.
- `npm run build` - passed under escalation; final run reported 9 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 244 errors and 129 warnings across 115 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, search route, store offer route, track versions route, track bulk-tags route, BeatMatchModal, and cron/stems routes.
- Direct API tests are still missing for the contacts, contacts bulk-tags, stems delivery, and public producer profile routes.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Search Offer Track Versions And Bulk Tags API Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the pass aligned with command-palette search, buyer offers, track version history, and producer bulk tag workflows from the full product prompt.
- `antigravity-testing-release`: ran focused API lint, TypeScript, direct test discovery, production build, and full-lint recount.

### Area Inspected

- `src/app/api/search/route.ts`
- `src/app/api/store/offer/route.ts`
- `src/app/api/tracks/[id]/versions/route.ts`
- `src/app/api/tracks/tags/bulk/route.ts`

### Changes Made

- Added local row contracts for search fallback tracks, projects, and contacts.
- Converted search catch handling to `unknown` and safe `errorMessage(...)` responses.
- Added typed track and creator-profile row contracts to the buyer offer route.
- Replaced loose track/profile casts in offer availability, seller lookup, track title, and producer contact email paths.
- Added a route-local track version row contract and typed the local fallback version sorting path.
- Added track id/tag row contracts to the track bulk-tags route and replaced explicit casts in Supabase owned-id extraction and local add/remove handling.
- Guarded local track-tag deletion so `deleteRow` only receives rows with a local id.

### Problems Discovered

- The search route had explicit-`any` casts in local-store fallback rows and catch handling.
- The buyer offer route had explicit-`any` casts around track availability, seller/title extraction, and creator profile email lookup.
- The track versions route had explicit-`any` casts in local fallback query/sort and catch handling.
- The track bulk-tags route mirrored the old untyped bulk tag pattern in owned-id extraction and local fallback add/remove handling.
- There are no direct tests for these four routes in the current tree.

### Problems Fixed

- `src/app/api/search/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/store/offer/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/tracks/[id]/versions/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/tracks/tags/bulk/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Search still returns scoped tracks, projects, and contacts for the command palette.
- Buyer offers still rate-limit public submissions, require store-listed tracks, persist buyer offers, create producer notifications, and best-effort email the producer.
- Track versions still require parent track ownership before reading versions.
- Track bulk tags still add/remove tags across owner-scoped tracks and preserve local fallback behavior.

### Tests Performed

- `npx eslint 'src/app/api/search/route.ts' 'src/app/api/store/offer/route.ts' 'src/app/api/tracks/[id]/versions/route.ts' 'src/app/api/tracks/tags/bulk/route.ts' --format json --output-file /tmp/antigravity-api-batch-2-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "api/(search|store/offer|tracks/.*/versions|tracks/tags/bulk)|track_versions|buyer_offers|bulk.*tags" src -g '*test*'` - found no direct tests for these routes.
- `npm run build` - passed under escalation; final run reported 19 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 228 errors and 129 warnings across 111 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, BeatMatchModal, nudge-stale cron, publish-scheduled cron, stems route, store facets route, tracks peaks route, and MediaSessionBridge.
- Direct API tests are missing for search, buyer offers, track versions, and track bulk-tags.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Cron Stems Facets And Peaks API Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the pass aligned with outreach follow-up cron, scheduled publishing, stems handling, store facets, and waveform peaks workflows from the full product prompt.
- `antigravity-testing-release`: ran focused API lint, TypeScript, direct/nearby route tests, production build, and full-lint recount.

### Area Inspected

- `src/app/api/cron/nudge-stale/route.ts`
- `src/app/api/cron/publish-scheduled/route.ts`
- `src/app/api/stems/route.ts`
- `src/app/api/store/facets/route.ts`
- `src/app/api/tracks/[id]/peaks/route.ts`
- `src/app/api/store/facets/route.test.ts`
- `src/app/api/stems/[jobId]/route.test.ts`

### Changes Made

- Added typed send/contact, due-track, stem, facet tag, and track peaks row contracts.
- Replaced explicit `any` casts in stale-nudge contact/nudge count handling and typed the cron update patch.
- Replaced explicit `any` casts in scheduled publish due-track id/title/user logging and subscriber title lookup.
- Typed local stems lookup/sorting by track id and created-at timestamp.
- Typed store facets local fallback tracks/tags and shared tag payload construction.
- Reworked the track peaks route so the owner-scoped Supabase update happens through a typed closure instead of storing an `any` admin client.

### Problems Discovered

- The stale nudge cron route had three explicit-`any` lint errors in joined contact rows, nudge count extraction, and mutable update patches.
- The scheduled publish cron route had three explicit-`any` lint errors in due-track id/title/user handling.
- The stems route had three explicit-`any` lint errors in local fallback lookup/sort.
- The store facets route had three explicit-`any` lint errors in local fallback tracks/tags.
- The track peaks route had three explicit-`any` lint errors around track/admin state and storage read error handling.

### Problems Fixed

- `src/app/api/cron/nudge-stale/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/cron/publish-scheduled/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/stems/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/store/facets/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/tracks/[id]/peaks/route.ts` now passes focused ESLint with zero errors and zero warnings.
- Stale nudges still require cron auth, only follow up sent-stage sends, and update final nudges to negotiating.
- Scheduled publishing still requires cron auth, publishes due tracks, and best-effort notifies drop subscribers.
- Stems still owner-gates track reads/jobs, dispatches to the configured backend, and persists pending job state.
- Store facets still return cacheable genre, mood, key, BPM, and price ranges for store-listed tracks.
- Peaks backfill still owner-gates the track, reads stored audio, extracts peaks, uploads a sidecar, and stamps `peaks_url`.

### Tests Performed

- `npx eslint 'src/app/api/cron/nudge-stale/route.ts' 'src/app/api/cron/publish-scheduled/route.ts' 'src/app/api/stems/route.ts' 'src/app/api/store/facets/route.ts' 'src/app/api/tracks/[id]/peaks/route.ts' --format json --output-file /tmp/antigravity-api-batch-3-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/store/facets/route.test.ts' 'src/app/api/stems/[jobId]/route.test.ts'` - passed, 2 files and 3 tests.
- `rg -n "cron/(nudge-stale|publish-scheduled)|api/stems|store/facets|tracks/.*/peaks|stems route|facets route" src -g '*test*'` - found direct facets route coverage and nearby stems job-route coverage; no direct cron or track peaks route tests.
- `npm run build` - passed under escalation; final run reported 23 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 213 errors and 129 warnings across 106 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, BeatMatchModal, MediaSessionBridge, LicenseBuilder, project share page, projects shares route, CRM toolbar/import, share modal, and FreeDownloadModal.
- Direct route tests are missing for stale-nudge cron, scheduled publish cron, top-level stems start/list, and track peaks backfill.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Player CRM Share And Store Modal Lint Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the pass aligned with player controls, store license/download flows, beat matching, share links, and CRM import/filter surfaces from the full product prompt.
- `antigravity-testing-release`: ran focused component lint, TypeScript, direct test discovery, production build, and full-lint recount.

### Area Inspected

- `src/components/player/MediaSessionBridge.tsx`
- `src/components/store/LicenseBuilder.tsx`
- `src/components/store/BeatMatchModal.tsx`
- `src/components/crm/ContactsToolbar.tsx`
- `src/components/crm/ImportContactsModal.tsx`
- `src/components/share/ShareModal.tsx`
- `src/components/store/FreeDownloadModal.tsx`

### Changes Made

- Typed Media Session seek action details with `MediaSessionActionDetails`.
- Replaced modal and license-builder catch-block `any` usage with shared `errorMessage(...)` handling.
- Removed unused CRM imports and typed popover trigger refs through callback refs.
- Added a typed `RecipientKind` for share audience variants and passed it directly to the dropdown.
- Replaced modal cover `<img>` tags with `next/image` using fixed dimensions and `unoptimized` for externally hosted artwork.
- Removed a stale hook-disable comment in Beat Match and escaped visible apostrophes flagged by React lint.

### Problems Discovered

- Media Session OS seek handlers used explicit `any` payloads.
- License Builder, Beat Match, Import Contacts, Share Modal, and Free Download Modal surfaced thrown values through explicit `any` catches.
- Contacts toolbar used `any` casts for popover refs and had an unused icon import.
- Share and free-download modals used raw `<img>` thumbnails that triggered Next image lint warnings.
- Beat Match had a now-unused hook lint suppression and visible unescaped apostrophe text.

### Problems Fixed

- `src/components/player/MediaSessionBridge.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/store/LicenseBuilder.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/store/BeatMatchModal.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/crm/ContactsToolbar.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/crm/ImportContactsModal.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/share/ShareModal.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/store/FreeDownloadModal.tsx` now passes focused ESLint with zero errors and zero warnings.
- Player media controls, license tier CRUD, beat matching, CRM import/filtering, share-link generation, and free-download submission behavior remain intact.

### Tests Performed

- `npx eslint 'src/components/player/MediaSessionBridge.tsx' 'src/components/store/LicenseBuilder.tsx' 'src/components/store/BeatMatchModal.tsx' 'src/components/crm/ContactsToolbar.tsx' 'src/components/crm/ImportContactsModal.tsx' 'src/components/share/ShareModal.tsx' 'src/components/store/FreeDownloadModal.tsx' --format json --output-file /tmp/antigravity-component-batch-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `rg -n "MediaSessionBridge|LicenseBuilder|BeatMatchModal|ContactsToolbar|ImportContactsModal|ShareModal|FreeDownloadModal|mediaSession|beat-match|free-download" src -g '*test*'` - found no direct tests for this component batch.
- `npm run build` - passed under escalation; final run reported 14 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 196 errors and 124 warnings across 99 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, project share page, projects shares route, and several two-error API routes.
- Direct component tests are missing for the player media-session bridge, license builder, beat matching, CRM import/filter toolbar, share modal, and free-download modal.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Store Telemetry Shares And Track License API Typing Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the pass aligned with project share management, abandoned-cart recovery, public comments, drop subscriptions, store play/event telemetry, and producer track-license configuration from the full product prompt.
- `antigravity-testing-release`: ran focused route/test lint, TypeScript, direct test coverage where available, production build, and full-lint recount.

### Area Inspected

- `src/app/api/projects/[id]/shares/route.ts`
- `src/app/api/cron/abandoned-carts/route.ts`
- `src/app/api/store/comments/[trackId]/route.ts`
- `src/app/api/store/drops/route.ts`
- `src/app/api/store/event/route.ts`
- `src/app/api/store/play/route.ts`
- `src/app/api/track-licenses/route.ts`
- `src/app/api/share/[token]/download/route.test.ts`

### Changes Made

- Added route-local row contracts for project shares, abandoned carts, commentable tracks, scheduled drops, store event tracks, playable tracks, global licenses, and track-license links.
- Replaced explicit `any` casts in local project-share queries and public track availability guards.
- Typed abandoned-cart dedupe rows, reminder items, and recovery-code reuse.
- Typed store event/play seller resolution so telemetry still denormalizes owner ids without loose casts.
- Typed the track-license merge map used to combine global license tiers with per-track overrides.
- Typed the share-download route test's mock Supabase query chain.

### Problems Discovered

- The project-share owner route had unused aliases plus explicit `any` casts in its local fallback query/sort path.
- Abandoned-cart recovery had untyped cart rows and reminder item extraction.
- Public store comments, drops, events, and play routes used explicit `any` casts around track availability and seller ownership.
- Track-license merging used explicit `any` casts for both global licenses and per-track link rows.
- The share-download route test used explicit `any` for its mock query chain.

### Problems Fixed

- `src/app/api/projects/[id]/shares/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/cron/abandoned-carts/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/store/comments/[trackId]/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/store/drops/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/store/event/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/store/play/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/track-licenses/route.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/api/share/[token]/download/route.test.ts` now passes focused ESLint with zero errors and zero warnings.
- Project-share listing/creation, cart nudges, public comments, drop subscriptions, store telemetry, store play tracking, track-license overrides, and share-download test coverage remain behaviorally intact.

### Tests Performed

- `npx eslint 'src/app/api/projects/[id]/shares/route.ts' 'src/app/api/cron/abandoned-carts/route.ts' 'src/app/api/store/comments/[trackId]/route.ts' 'src/app/api/store/drops/route.ts' 'src/app/api/store/event/route.ts' 'src/app/api/store/play/route.ts' 'src/app/api/track-licenses/route.ts' 'src/app/api/share/[token]/download/route.test.ts' --format json --output-file /tmp/antigravity-api-two-error-batch-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/share/[token]/download/route.test.ts'` - passed, 1 file and 4 tests.
- `rg -n "projects/.*/shares|abandoned-carts|store/(comments|drops|event|play)|track-licenses|share/.*/download" src -g '*test*'` - found direct share-download route coverage only.
- `npm run build` - passed under escalation; final run reported 19 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 180 errors and 122 warnings across 91 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, project share page, and remaining two-error UI/API files.
- Direct tests are missing for project share owner route, abandoned-cart cron, public comments, drop subscriptions, store event telemetry, store play telemetry, and track-license configuration.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Embed Metadata CRM And Store Contact Lint Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the pass aligned with embeddable beat previews, public metadata cards, CRM contact tables, command-palette playback, store voice tags, storefront contact, and track catalogue test coverage from the full product prompt.
- `antigravity-testing-release`: ran focused lint, TypeScript, direct route tests where available, production build, and full-lint recount.

### Area Inspected

- `src/app/api/tracks/route.test.ts`
- `src/app/embed/[id]/page.tsx`
- `src/app/store/[id]/layout.tsx`
- `src/app/store/playlists/[id]/layout.tsx`
- `src/app/store/producer/[slug]/layout.tsx`
- `src/app/store/projects/[id]/layout.tsx`
- `src/components/crm/ContactsTable.tsx`
- `src/components/nav/CommandPalette.tsx`
- `src/components/player/VoiceTagPlayer.tsx`
- `src/components/store/StoreContactForm.tsx`

### Changes Made

- Typed the `/api/tracks` route-test local row predicate.
- Reworked embed page browser-derived `topLevel` and `origin` values into lazy state initializers and memoized the iframe snippet.
- Added typed metadata row contracts for public track, playlist, producer, and project bundle layout metadata.
- Replaced CRM table render-time `Date.now()` calls with a stable mount-time value.
- Typed command-palette flattened items with `LucideIcon` and used the shared player `Track` type for play handoff.
- Added a voice-tag track extension for preview-only voice-tag fields.
- Replaced Store Contact Form catch-block `any` usage with shared `errorMessage(...)` handling and escaped visible apostrophe text.

### Problems Discovered

- The tracks route test used explicit `any` row predicates in local-store mocks.
- Embed page synchronously set browser-derived state inside effects, which React lint flags as cascading render risk.
- Public metadata layouts used explicit `any` casts for Supabase rows and creator profile rows.
- CRM table called `Date.now()` during render in desktop and mobile row branches.
- Command Palette used an explicit `any` icon type and cast search track results to the player track shape.
- VoiceTagPlayer used explicit `any` to read store-only voice-tag fields from the current player track.
- Store Contact Form surfaced thrown values through an explicit `any` catch and had visible unescaped apostrophe text.

### Problems Fixed

- `src/app/api/tracks/route.test.ts` now passes focused ESLint with zero errors and zero warnings.
- `src/app/embed/[id]/page.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/app/store/[id]/layout.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/app/store/playlists/[id]/layout.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/app/store/producer/[slug]/layout.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/app/store/projects/[id]/layout.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/crm/ContactsTable.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/nav/CommandPalette.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/player/VoiceTagPlayer.tsx` now passes focused ESLint with zero errors and zero warnings.
- `src/components/store/StoreContactForm.tsx` now passes focused ESLint with zero errors and zero warnings.
- Embed preview rendering, public share metadata, CRM contact recency display, command-palette playback, voice-tag ducking, store contact submission, and track route pagination tests remain behaviorally intact.

### Tests Performed

- `npx eslint 'src/app/api/tracks/route.test.ts' 'src/app/embed/[id]/page.tsx' 'src/app/store/[id]/layout.tsx' 'src/app/store/playlists/[id]/layout.tsx' 'src/app/store/producer/[slug]/layout.tsx' 'src/app/store/projects/[id]/layout.tsx' 'src/components/crm/ContactsTable.tsx' 'src/components/nav/CommandPalette.tsx' 'src/components/player/VoiceTagPlayer.tsx' 'src/components/store/StoreContactForm.tsx' --format json --output-file /tmp/antigravity-ui-metadata-batch-eslint.json` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/tracks/route.test.ts'` - passed, 1 file and 5 tests.
- `rg -n "api/tracks|EmbedPage|embed/\\[id\\]|generateMetadata|ContactsTable|CommandPalette|VoiceTagPlayer|StoreContactForm" src -g '*test*'` - found direct `/api/tracks` route coverage only.
- `npm run build` - passed under escalation; final run reported 11 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 160 errors and 122 warnings across 81 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, project share page, store project access page, MusicPortfolio, sales route tests, playlist detail page, and TrackVersionsPanel.
- Direct tests are missing for embed page behavior, public metadata layouts, CRM table rendering, Command Palette interactions, VoiceTagPlayer playback overlay, and Store Contact Form submission.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Small Route Share Variant And Store Utility Lint Cleanup

### Skills Used

- `beatstor-product-orchestrator`: kept the pass aligned with invites, notifications, project comments, buyer account portal, beat match, project storefront access, promo validation, Stripe diagnostics, similarity/stem APIs, multipart upload, store metadata, share variants, track-license editing, and heatmap surfaces from the full product prompt.
- `antigravity-testing-release`: ran focused lint, TypeScript, direct route tests where available, production build, and full-lint recount.

### Area Inspected

- `src/app/api/invite/route.ts`
- `src/app/api/notifications/route.ts`
- `src/app/api/projects/[id]/comments/[commentId]/route.ts`
- `src/app/api/store/account/portal/route.ts`
- `src/app/api/store/beat-match/route.ts`
- `src/app/api/store/projects/[id]/route.test.ts`
- `src/app/api/store/projects/access/by-session/route.ts`
- `src/app/api/store/promo/route.test.ts`
- `src/app/api/stripe/diagnostics/route.ts`
- `src/app/api/tracks/[id]/similar/route.ts`
- `src/app/api/tracks/[id]/stem-files/route.ts`
- `src/app/api/upload/abort/route.ts`
- `src/app/api/upload/part/route.ts`
- `src/app/store/layout.tsx`
- `src/components/share/variants/FriendShareVariant.tsx`
- `src/components/share/variants/ProducerShareVariant.tsx`
- `src/components/share/variants/RapperShareVariant.tsx`
- `src/components/store/TrackLicensePanel.tsx`
- `src/components/tracks/TrackHeatmap.tsx`

### Changes Made

- Added typed row/result contracts for invites, notifications, buyer portal customer lookup, beat-match genre tags, project access tokens, Stripe diagnostics, stem-file positions, and store metadata.
- Replaced explicit `any` catch blocks in project comment deletion, similar-track lookup, upload abort/part, TrackLicensePanel, and TrackHeatmap with `unknown` plus `errorMessage(...)`.
- Typed the project storefront route-test mock queue and changed the promo route test helper to create a `NextRequest`.
- Removed unnecessary share-variant casts into `ShareWaveformVinyl` and removed an unused `useState` import.
- Replaced Producer share track-list artwork `<img>` with `next/image` using fixed dimensions and `unoptimized`.

### Problems Discovered

- Several small API routes still relied on explicit `any` for Supabase rows or catch blocks.
- Store project and promo route tests used broad mock/request casts.
- Share variants had unnecessary casts to satisfy a compatible local track shape.
- Producer share variant used a raw thumbnail `<img>`.
- Store utility components surfaced thrown values through explicit `any` catches.

### Problems Fixed

- All 19 files in this pass now pass focused ESLint with zero errors and zero warnings.
- Invites, notifications, project-comment moderation, buyer portal, beat match, project access lookup, promo validation, Stripe diagnostics, similarity, stem files, upload abort/part, store metadata, share variants, track-license editing, and heatmap behavior remain intact.

### Tests Performed

- `npx eslint ... --format json --output-file /tmp/antigravity-small-one-error-batch-eslint.json` - passed with 0 errors and 0 warnings for all 19 touched files.
- `npx tsc --noEmit` - passed.
- `npm test -- 'src/app/api/store/projects/[id]/route.test.ts' src/app/api/store/promo/route.test.ts` - passed, 2 files and 11 tests.
- `npm test -- src/app/api/upload/part/route.test.ts` - passed, 1 file and 4 tests.
- `rg -n "api/(invite|notifications|store/beat-match|stripe/diagnostics|upload/(abort|part)|tracks/.*/similar|tracks/.*/stem-files)|TrackHeatmap|TrackLicensePanel|FriendShareVariant|ProducerShareVariant|RapperShareVariant|store/layout|store/promo|store/projects/.*/route" src -g '*test*'` - found direct project route, promo route, and upload-part route coverage only.
- `npm run build` - passed under escalation; final run reported 10 warnings in the known audio-conversion trace class.
- `npm run lint` - still failed globally, now at 141 errors and 120 warnings across 62 files.

### Remaining Concerns

- Full repository lint still fails outside focused files cleaned in recent passes.
- The largest remaining lint clusters are dashboard library, store editor, Stripe webhook, analytics dashboard API, webhook tests, TrackDetailsDrawer, AddFromLibraryModal, project share page, store project access page, MusicPortfolio, sales route tests, playlist detail page, and TrackVersionsPanel.
- Direct tests are missing for many small routes and UI surfaces cleaned in this pass, including invite, notifications, project-comment delete, buyer portal, beat match, diagnostics, similar tracks, stem files, upload abort, store metadata, share variants, TrackLicensePanel, and TrackHeatmap.
- Turbopack NFT warnings remain documented but not eliminated.

## 2026-07-25 - Listed Waveform Backfill Scope

### Skills Used

- `producer-dashboard`: kept the Store Editor action focused on listed buyer-facing beats.
- `cover-waveform-player`: preserved the real-peaks contract so storefront waveforms come from decoded sidecars instead of placeholders.
- `database-and-api-architecture`: kept the owner-gated API route server-side and added a scoped query option.
- `qa-and-regression-testing`: added direct route coverage and ran focused verification.

### Area Inspected

- `src/app/api/tracks/peaks/backfill-all/route.ts`
- `src/app/api/tracks/peaks/backfill-all/route.test.ts`
- `src/app/(dashboard)/store-editor/page.tsx`
- `src/app/api/tracks/store-summary/route.test.ts`
- `src/lib/store-editor/attention-issues.test.ts`

### Changes Made

- Added `?store_listed=1` support to the owner-only peaks backfill API.
- Returned a `scope` field in the backfill summary so callers can distinguish all-track and listed-track runs.
- Updated the Store Editor Waveforms panel to call the listed-only backfill path.
- Reused the listed missing-waveform count for the section badge and button label.
- Added direct tests for listed-only filtering, legacy all-track scope, and per-track extraction failure reporting.

### Tests Performed

- `npm test -- 'src/app/api/tracks/peaks/backfill-all/route.test.ts' 'src/app/api/tracks/store-summary/route.test.ts' src/lib/store-editor/attention-issues.test.ts src/lib/audio/visual-peaks.test.ts src/lib/audio/cdn.test.ts` - passed, 5 files and 23 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint 'src/app/api/tracks/peaks/backfill-all/route.ts' 'src/app/api/tracks/peaks/backfill-all/route.test.ts' src/lib/store-editor/attention-issues.ts src/lib/store-editor/attention-issues.test.ts 'src/app/api/tracks/store-summary/route.ts' 'src/app/api/tracks/store-summary/route.test.ts'` - passed with 0 errors and 0 warnings.

### Remaining Concerns

- Full Store Editor page lint was not rerun in this pass because the file still contains broad pre-existing lint debt unrelated to this waveform scope change.
- Browser verification was not repeated because this pass changed an auth-gated button/API contract already covered by TypeScript and focused route tests.

## 2026-07-25 - DAW Waveform Grid And Transients

### Skills Used

- `cover-waveform-player`: upgraded real peak rendering while preserving the single global audio engine.
- `producer-dashboard`: kept waveform improvements aligned with Store Editor and buyer-facing preview readiness.
- `qa-and-regression-testing`: added helper coverage and ran focused player checks.

### Area Inspected

- `src/lib/audio/visual-peaks.ts`
- `src/lib/audio/visual-peaks.test.ts`
- `src/components/player/CoverWaveform.tsx`
- `src/components/player/MiniWaveform.tsx`

### Changes Made

- Added a reusable `buildDawWaveformBars(...)` helper that derives beat-grid, downbeat, transient, and color-band metadata from normalized peak arrays.
- Updated the expanded cover waveform to render subtle beat-grid lines behind the real peaks and slightly emphasize downbeat bars/transients.
- Updated compact mini waveforms to show the same beat-grid/downbeat structure while keeping them pure SVG observers of the global player.
- Added tests for grid/downbeat placement and transient detection.

### Tests Performed

- `npm test -- src/lib/audio/visual-peaks.test.ts src/lib/audio/cdn.test.ts src/lib/audio/player-status.test.ts src/lib/audio/seek-accessibility.test.ts` - passed, 4 files and 25 tests.
- `npx tsc --noEmit` - passed.
- `npx eslint src/components/player/CoverWaveform.tsx src/components/player/MiniWaveform.tsx src/lib/audio/visual-peaks.ts src/lib/audio/visual-peaks.test.ts` - passed with 0 errors and 0 warnings.

### Remaining Concerns

- Browser screenshot verification was not repeated in this pass; this was a rendering-model and SVG markup change covered by TypeScript, lint, and focused unit tests.
- Full repository lint still has unrelated pre-existing failures outside the focused player files.

## 2026-07-25 - Access Playlist Portfolio And Single-Error Cleanup

### Skills Used

- `.codex/skills/beatstor-product-orchestrator`: kept the pass aligned with the product prompt execution backlog and public-store/dashboard behavior.
- `.codex/skills/antigravity-testing-release`: used focused lint, direct tests, typecheck, production build, and full lint recount before handoff.

### Area Inspected

- `src/app/store/projects/access/[token]/page.tsx`
- `src/app/store/playlists/[id]/page.tsx`
- `src/components/library/MusicPortfolio.tsx`
- `src/components/tracks/TrackVersionsPanel.tsx`
- `src/components/calendar/CalendarView.tsx`
- `src/components/crm/BeatLog.tsx`
- `src/components/library/LibraryVersionHistory.tsx`
- `src/components/lyrics/ToplineRecorder.tsx`
- `src/app/(dashboard)/contacts/page.tsx`
- `src/app/api/sales/route.test.ts`

### Changes Made

- Replaced project-access follow-state initialization effects with a `useSyncExternalStore` localStorage subscription and same-tab refresh event.
- Stabilized query fallback arrays for project access and public playlist pages.
- Replaced small public/store thumbnails with `next/image`.
- Removed unused sales-test helpers and gave the Supabase mock queue a structural type.
- Memoized track-version fetching and converted loose catch blocks to `unknown` plus `errorMessage`.
- Added concrete calendar/topline data shapes and removed raw `any`.
- Removed render-time `Date.now()` reads from CRM and library version-history presentation.

### Tests Performed

- `npx eslint 'src/app/store/projects/access/[token]/page.tsx' src/components/library/MusicPortfolio.tsx src/app/api/sales/route.test.ts 'src/app/store/playlists/[id]/page.tsx' src/components/tracks/TrackVersionsPanel.tsx src/components/calendar/CalendarView.tsx 'src/app/(dashboard)/contacts/page.tsx' src/components/crm/BeatLog.tsx src/components/library/LibraryVersionHistory.tsx src/components/lyrics/ToplineRecorder.tsx` - passed with 0 errors and 0 warnings.
- `npm test -- src/app/api/sales/route.test.ts` - passed, 1 file and 5 tests.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed under escalation; build still reports the known Turbopack NFT tracing warnings through `src/lib/audio/convert.ts` and `next.config.ts`.
- `npm run lint -- --format json --output-file /tmp/antigravity-full-eslint.json` - still fails globally, now at 131 errors and 104 warnings across 52 files.

### Remaining Concerns

- Full repository lint still fails outside this focused slice; largest clusters remain dashboard library, Store Editor, Stripe webhook, analytics route, webhook tests, TrackDetailsDrawer, and AddFromLibraryModal.
- Browser screenshot verification was not repeated for these small lint/type cleanups.
- Turbopack NFT tracing warnings remain unresolved and pre-existing.

## 2026-07-25 - Producer Library Modal And Drawer Lint Cleanup

### Skills Used

- `.codex/skills/beatstor-product-orchestrator`: kept this continuation focused on producer workflow readiness and the prompt execution backlog.
- `.codex/skills/antigravity-testing-release`: used focused lint, typecheck, production build, and full lint recount for verification.

### Area Inspected

- `src/components/projects/AddFromLibraryModal.tsx`
- `src/components/tracks/TrackDetailsDrawer.tsx`
- `src/components/tracks/drawer/DrawerStemOverlay.tsx`
- `src/components/tracks/drawer/TrackMetadataEditor.tsx`
- `src/lib/types/index.ts`

### Changes Made

- Added concrete lean library-track, tag, pagination, add-response, stem-job, and API-error response types.
- Replaced raw `any` usage in the add-from-library modal and track drawer with local structural types.
- Stabilized the modal track query builder with `useCallback` and removed the hook dependency suppression.
- Rewrote selection toggles, playback handling, and notes rollback from side-effect ternaries/destructuring to explicit branch logic.
- Routed drawer catch blocks through `errorMessage`.
- Replaced the modal thumbnail `<img>` with `next/image`.

### Tests Performed

- `npx eslint src/components/projects/AddFromLibraryModal.tsx` - passed with 0 errors and 0 warnings.
- `npx eslint src/components/projects/AddFromLibraryModal.tsx src/components/tracks/TrackDetailsDrawer.tsx src/components/tracks/drawer/TrackMetadataEditor.tsx` - passed with 0 errors and 0 warnings.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed under escalation; build still reports the known Turbopack NFT tracing warnings through `src/lib/audio/convert.ts` and `next.config.ts`.
- `npm run lint -- --format json --output-file /tmp/antigravity-full-eslint.json` - still fails globally, now at 115 errors and 98 warnings across 50 files.

### Remaining Concerns

- Full repository lint still fails outside this focused slice; largest clusters are now dashboard library, Store Editor, Stripe webhook, analytics route, webhook tests, and project share page.
- No direct component tests exist for the add-from-library modal or track details drawer; this pass relied on focused lint, TypeScript, and production build.
- Browser verification was not repeated for this lint/type cleanup pass.
- Turbopack NFT tracing warnings remain unresolved and pre-existing.

## 2026-07-25 - Project Share And Webhook Test Lint Cleanup

### Skills Used

- `.codex/skills/beatstor-product-orchestrator`: kept this pass aligned with public share behavior and commerce verification.
- `.codex/skills/antigravity-testing-release`: used focused lint, the Stripe webhook test suite, TypeScript, production build, and full lint recount.

### Area Inspected

- `src/app/projects/share/[token]/page.tsx`
- `src/app/api/stripe/webhook/route.test.ts`

### Changes Made

- Added a typed project-share API response shape and removed unused stems state from the project share page.
- Replaced project share cover thumbnails with `next/image`.
- Escaped the view-only comments copy for React text lint.
- Typed the Stripe webhook test's table/op-dispatched fake Supabase client, including write payloads and thenable callbacks, without changing test behavior.
- Fixed a TypeScript nullability mismatch by normalizing absent `share` payloads to `null`.

### Tests Performed

- `npx eslint 'src/app/projects/share/[token]/page.tsx'` - passed with 0 errors and 0 warnings.
- `npx eslint 'src/app/projects/share/[token]/page.tsx' src/app/api/stripe/webhook/route.test.ts` - passed with 0 errors and 0 warnings.
- `npm test -- src/app/api/stripe/webhook/route.test.ts` - passed, 1 file and 12 tests.
- `npx tsc --noEmit` - initially failed on `setShare(data.share)` nullability, then passed after normalizing to `data.share ?? null`.
- `npm run build` - initially failed on the same nullability issue, then passed under escalation; build still reports the known Turbopack NFT tracing warnings through `src/lib/audio/convert.ts` and `next.config.ts`.
- `npm run lint -- --format json --output-file /tmp/antigravity-full-eslint.json` - still fails globally, now at 102 errors and 94 warnings across 48 files.

### Remaining Concerns

- Full repository lint still fails outside this focused slice; largest clusters are dashboard library, Store Editor, Stripe webhook route, and analytics route.
- Browser verification was not repeated for this lint/type cleanup pass.
- Turbopack NFT tracing warnings remain unresolved and pre-existing.

## 2026-07-25 - Analytics API Route Lint Cleanup

### Skills Used

- `.codex/skills/beatstor-product-orchestrator`: kept this pass tied to the producer analytics and sales-visibility requirements in the full prompt.
- `.codex/skills/antigravity-testing-release`: used focused lint, funnel helper tests, TypeScript, production build, and full lint recount.

### Area Inspected

- `src/app/api/analytics/route.ts`
- `src/lib/contracts/index.ts`
- `src/lib/store/funnel.ts`

### Changes Made

- Added local Supabase row interfaces for purchases, projects, project access links, share links, share plays, store plays, track titles, and store events.
- Removed the unused project-id array.
- Replaced all explicit `any` casts with typed boundary casts.
- Changed `playsByTrack` to `const`.
- Added null guards for share-link tokens, legacy project IDs, and nullable activity timestamps exposed by the new types.
- Preserved the existing analytics response shape and aggregation behavior.

### Tests Performed

- `npx eslint src/app/api/analytics/route.ts` - passed with 0 errors and 0 warnings.
- `npm test -- src/lib/store/funnel.test.ts` - passed, 1 file and 6 tests.
- `npx tsc --noEmit` - initially surfaced nullable token/project/date values after typing, then passed after explicit guards.
- `npm run build` - passed under escalation; build still reports the known Turbopack NFT tracing warnings through `src/lib/audio/convert.ts` and `next.config.ts`.
- `npm run lint -- --format json --output-file /tmp/antigravity-full-eslint.json` - still fails globally, now at 87 errors and 93 warnings across 47 files.

### Remaining Concerns

- Full repository lint still fails outside this focused slice; largest error clusters are dashboard library, Store Editor, and Stripe webhook route.
- No direct route test exists for `/api/analytics`; this pass relied on focused lint, TypeScript, the covered funnel helper, and production build.
- Browser verification was not repeated for this API lint/type cleanup pass.
- Turbopack NFT tracing warnings remain unresolved and pre-existing.

## 2026-07-25 - Stripe Webhook Route Lint Cleanup

### Skills Used

- `.codex/skills/beatstor-product-orchestrator`: kept this pass aligned with the commerce, fulfillment, refunds, and analytics event requirements in the full prompt.
- `.codex/skills/antigravity-testing-release`: used focused lint, the dedicated webhook route test suite, TypeScript, production build, and full lint recount.

### Area Inspected

- `src/app/api/stripe/webhook/route.ts`
- `src/app/api/stripe/webhook/route.test.ts`
- `src/lib/store/license-entitlements.ts`

### Changes Made

- Added local webhook shapes for checkout sessions, events, charges, track title rows, profile rows, project access rows, purchase rows, and refund notification rows.
- Replaced every explicit `any` in the webhook route with typed boundary casts or existing parsers.
- Used `parsePurchaseLineItem` for refund exclusive relisting instead of manually trusting raw `line_items`.
- Preserved existing checkout, project-bundle, refund/dispute, notification, and fulfillment behavior.

### Tests Performed

- `npx eslint src/app/api/stripe/webhook/route.ts` - passed with 0 errors and 0 warnings.
- `npm test -- src/app/api/stripe/webhook/route.test.ts` - passed, 1 file and 12 tests.
- `npx tsc --noEmit` - passed.
- `npm run build` - passed under escalation; build still reports the known Turbopack NFT tracing warnings through `src/lib/audio/convert.ts` and `next.config.ts`.
- `npm run lint -- --format json --output-file /tmp/antigravity-full-eslint.json` - still fails globally, now at 67 errors and 93 warnings across 46 files.

### Remaining Concerns

- Full repository lint still fails; the only remaining error-bearing files are now the dashboard Library page and Store Editor page.
- Browser verification was not repeated for this API lint/type cleanup pass.
- Turbopack NFT tracing warnings remain unresolved and pre-existing.

## 2026-07-25 - Repository Lint Zero And Build Gate Restoration

### Skills Used

- `.codex/skills/beatstor-product-orchestrator`: read the log tail and `references/current-progress-map.md` to pick the last open blocking lane (full-repo lint failure) rather than starting a new feature.
- `.codex/skills/producer-dashboard`: kept Library and Store Editor typing aligned with the producer catalogue, listing, and publishing surfaces they serve.
- `.codex/skills/database-and-api-architecture`: typed the `/api/tracks`, `/api/playlists`, and `/api/projects` response boundaries these pages consume.
- `.codex/skills/antigravity-testing-release`: ran focused lint, full typecheck, the whole Vitest suite, production build, and a full lint recount.

### Area Inspected

- `src/app/(dashboard)/library/page.tsx`
- `src/app/(dashboard)/store-editor/page.tsx`
- `src/lib/types/index.ts`
- `src/lib/errors.ts`
- `src/lib/dashboard/home-config.ts`
- `src/components/tracks/TrackCard.tsx` (existing inline-tag typing pattern)
- `tsconfig.json`

### Changes Made

- Library page: added local `TrackTag` / `TrackWithInlineTags` types mirroring the existing `TrackCard.tsx` pattern for the API's inlined `track_tags(tag, category)` join, plus `HomePlaylist` / `HomeProject` types for the read-time `track_count` join.
- Library page: removed every explicit `any` (45 errors) — typed smart-playlist filters as `Record<string, unknown>`, narrowed the persisted `typeFilter` through an explicit union guard instead of a bare `string` cast, dropped unnecessary casts on `store_sort_order` / `store_listed` / `status` (already on `Track`), and typed `playTrack`, the mini-card props, and the `HomeRow` props.
- Library page: replaced `catch (err: any)` + `err.message` with `catch (err)` + `errorMessage(err)` in five handlers.
- Store Editor: added `ApiTrackRow` and `ApiProjectRow` boundary types, typed `mapTrackRow`, and replaced every `as any[]` / `(p: any)` cast on the tracks, producer-picks, summary, and projects payloads.
- Store Editor: replaced all `catch (err: any)` blocks with `errorMessage(err)`.
- Store Editor: converted four internal `<a href="/library|/playlists|/projects">` navigations to `next/link` `<Link>` (`@next/next/no-html-link-for-pages`).
- `tsconfig.json`: excluded the untracked, unrelated root folder `Remix:-PATTERN-MACHINE` from the app's TypeScript scope.

### Problems Discovered

- Full-repo lint had been failing for many passes with the last 67 errors concentrated in exactly two files, both of which are large client pages rather than API routes.
- The persisted smart-playlist `typeFilter` was previously written into typed state via an unchecked `string`, so a stale or hand-edited saved filter could set an invalid filter value.
- `npm run build` failed at the type-check stage even though `npx tsc --noEmit` passed: an untracked, unrelated project folder (`Remix:-PATTERN-MACHINE/`, a separate Gemini image app) had been dropped into the repository root, and the `**/*.tsx` include glob pulled its `./types.ts`-style imports into the Next build's type check.

### Problems Fixed

- Repository lint now reports 0 errors across all files for the first time in this log; the remaining 93 warnings are the pre-existing `no-img-element`, `exhaustive-deps`, and unused-symbol baseline.
- Invalid persisted `typeFilter` values are now rejected by an explicit union guard rather than silently applied.
- The production build gate is restored without deleting or modifying the user's unrelated folder.

### Tests Performed

- `npx eslint "src/app/(dashboard)/library/page.tsx"` - 0 errors, 2 pre-existing warnings.
- `npx eslint "src/app/(dashboard)/store-editor/page.tsx"` - 0 errors, 14 pre-existing warnings.
- `npx tsc --noEmit` - passed.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed after the tsconfig exclusion; Turbopack NFT tracing warnings through `src/lib/audio/convert.ts` and `next.config.ts` remain known and pre-existing.
- `npm run lint -- --format json --output-file /tmp/antigravity-full-eslint.json` - 0 errors, 93 warnings, 0 files with errors.

### Remaining Concerns

- Browser verification was not run for this typing/lint pass; both pages are large client surfaces and deserve an authenticated smoke of the Library home rows, store-order reordering, and the Store Editor listing manager before release.
- The 93 remaining warnings are unaddressed by design; the `no-img-element` cluster overlaps the planned visual pass and should be resolved there rather than piecemeal.
- `Remix:-PATTERN-MACHINE/` is still present and untracked in the repository root; it is excluded from typecheck but should be moved out of the repo or gitignored by the owner.
- The product owner has flagged the current UI as too busy; the next lane is a design-direction pass documented in `docs/design-direction.md`, not further lint work.

## 2026-07-25 - Quiet Luxury Pass 1: Store Cards And List Rows

### Skills Used

- `.codex/skills/beatstor-product-orchestrator`: confirmed the lint lane was closed and switched to the product owner's newly-raised visual lane rather than opening another cleanup pass.
- `.codex/skills/quiet-luxury-ui` (new this pass): applied the reduction-first workflow and the before/after noise-count gate.
- `high-end-visual-design` (installed Claude skill): used for motion easing, soft-edge treatment, and whitespace discipline. Its "double-bezel" and maximalist archetype guidance was deliberately NOT applied - that pattern is a source of the busyness the owner is asking to remove, and the reconciliation is recorded in `docs/design-direction.md`.
- `.codex/skills/beatstor-design-system`: kept every value inside the existing token set.
- `.codex/skills/accessibility-and-keyboard-navigation`: preserved role, tabIndex, key handling, aria labels/pressed/expanded, and tap targets.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full test suite, production build.

### Area Inspected

- `src/components/store/BeatCard.tsx`
- `src/components/store/StoreListView.tsx`
- `src/app/store/page.tsx` (to confirm which list renderer is live)

### Changes Made

- Added `docs/design-direction.md` as the master visual prompt: seven ordered principles, hard constraints, surface order, and a per-surface definition of done.
- Added the `.codex/skills/quiet-luxury-ui` skill and pointed the orchestrator's `current-progress-map.md` at it as the active lane.
- `BeatCard`: removed the gradient "bezel" tray wrapper, the stacked ring shadow, the hover drop shadow, the duplicated price pill on the cover, the pulsing playing dot, and the title text-shadow. Playing/preview state now reads once, through the accent border. Action strip prices are single-line instead of stacked number-over-microlabel, and the accent-tinted exclusive block became accent text.
- `StoreListView`: removed the blurred hovered-cover backdrop and its gradient overlay, dropped `backdrop-blur-2xl` from the scrolling panel, removed the heavy panel shadow, and deleted the now-unused `hoveredCover` memo and `useMemo` import. Title dropped from 16px bold to 14px semibold to match the card. Lease/Exclusive became single-line actions with one accent. Decorative accent tint on genre tags removed. Rating and wishlist now share the documented `#c8a84b` star token instead of a second gold. Buy-action tap targets raised from 36px to 40px.

### Problems Discovered

- The two store surfaces used different anatomies for the same information: the grid card showed the price twice (cover pill plus action strip) while the list row stacked a 12px price over a 7px uppercase microlabel. The same beat therefore looked like two different products depending on view mode.
- `BeatCard` signalled "playing" four separate ways at once - bezel gradient tint, ring shadow, pulsing dot, and accent title colour.
- `StoreListView` applied `backdrop-blur-2xl` to the scrolling results panel. Beyond the visual noise this violates the performance guardrail against blur on scrolling containers, which forces continuous GPU repaints on mobile.
- Mono-uppercase microlabel styling was being used on buttons ("Choose license", "Free", "Lease", "Excl."), where the design direction reserves that treatment for true metadata only.
- Two different golds were in use for the same semantic idea - `#D6BE7A` for rating and wishlist against the documented `#c8a84b` star token.

### Problems Fixed

- `BeatCard` noise counts: text sizes 4 -> 3, radii 4 -> 2, shadow treatments 4 -> 0, hardcoded hex colours 8 -> 5, gradient/bezel layers 7 -> 0.
- `StoreListView` noise counts: text sizes 6 -> 3, radii 4 -> 3, shadow treatments 2 -> 1, decorative gradient/blur layers 2 -> 0.
- Grid and list modes now share one row/card anatomy, one accent meaning, and one metadata type scale.

### Tests Performed

- `npx tsc --noEmit` - passed.
- `npx eslint src/components/store/BeatCard.tsx src/components/store/StoreListView.tsx` - 0 errors, 0 warnings.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- Browser verification has not been run for this pass. The visual claims here are structural (counted classes), not observed; the store grid and list need a real viewport check at 375px and desktop before this surface is called done.
- The remaining `no-img-element` warnings still overlap this lane and should be absorbed by later surface passes rather than fixed piecemeal.
- Next surface in the ordered list: `/store/[id]` detail plus the preview drawer, cart drawer, and checkout.

## 2026-07-25 - Quiet Luxury Pass 2a: Preview And Cart Drawers

### Skills Used

- `.codex/skills/quiet-luxury-ui`: reduction-first workflow and the before/after noise-count gate.
- `.codex/skills/beatstor-design-system`: kept every value inside the existing token set.
- `.codex/skills/marketplace-and-licensing`: preserved the license-tier selection and add-to-cart contract while restyling the buy bar.
- `.codex/skills/accessibility-and-keyboard-navigation`: preserved aria labels on close/play, tap sizing, and focus behavior.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build.

### Area Inspected

- `src/components/store/BeatPreviewDrawer.tsx`
- `src/components/store/CartDrawer.tsx`
- `src/app/store/[id]/page.tsx` and `src/app/store/checkout/page.tsx` (audited only - see Remaining Concerns)

### Changes Made

- `BeatPreviewDrawer`: removed the duplicate "Full page" call to action from the cover hero (the full-width link at the end of the scroll area is now the single route to the detail page), removed the redundant "Preview" badge chip, and dropped the play control's heavy drop shadow.
- `BeatPreviewDrawer`: the buy bar is now a solid accent button on one line instead of a two-tone gradient with the tier name stacked above the price as a microlabel. This also removed `#c5a880`, an undocumented colour that existed only inside that gradient.
- `BeatPreviewDrawer`: hero title 22px bold to 20px semibold, hero type label moved off the accent onto the metadata scale, studio-spec tiles moved from inline `style` objects to classes, and the similar-beats rows unified to the 11px body size with an 8px thumbnail radius.
- `CartDrawer`: replaced the three-stop gradient plus `backdrop-blur-2xl` footer with a solid surface, normalised inputs to the 8px control radius, and collapsed the type scale.

### Problems Discovered

- The preview drawer offered two separate routes to the same destination - an accent-tinted pill crowding the hero title and a full-width link at the bottom - so the hero had two competing calls to action on top of the play control.
- The buy bar repeated the pattern already removed from the store cards: a mono microlabel stacked over the value.
- `#c5a880` appeared nowhere in the design tokens and existed solely as the second stop of the buy-bar gradient.
- The accent was being used decoratively for the hero type label, which conflicts with reserving it for primary action and active state.

### Problems Fixed

- `BeatPreviewDrawer` noise counts: text sizes 6 -> 3, radii 4 -> 3, shadow treatments 1 -> 0, hardcoded hex colours 9 -> 6. The two remaining gradients are the cover fallback and the title scrim, both functional.
- `CartDrawer` noise counts: text sizes 4 -> 3, radii 3 -> 2, decorative gradient/blur layers 2 -> 0.
- The drawers now share the store cards' anatomy: one accent, one metadata scale, single-line price actions.

### Tests Performed

- `npx tsc --noEmit` - passed.
- `npx eslint src/components/store/BeatPreviewDrawer.tsx src/components/store/CartDrawer.tsx` - 0 errors, 0 warnings.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- Surface 2 was deliberately split. `src/app/store/[id]/page.tsx` (1003 lines, 13 distinct text sizes, 14 distinct radii, 12 gradients, 18 hex colours) and `src/app/store/checkout/page.tsx` (803 lines, 11 text sizes, 15 hex colours) are the two densest files in the store and each deserve their own reviewable pass. The detail page is the single worst offender in the codebase by every noise metric.
- Browser verification still outstanding for all quiet-luxury passes so far; the claims are counted class changes, not observed rendering.
- Next passes: 2b `/store/[id]` detail page, then 2c checkout.

## 2026-07-25 - Quiet Luxury Pass 2b: Store Detail Page

### Skills Used

- `.codex/skills/quiet-luxury-ui`: reduction-first workflow and the before/after noise-count gate.
- `.codex/skills/beatstor-design-system`: token vocabulary for the collapsed type and radius scales.
- `.codex/skills/marketplace-and-licensing`: preserved the license-tier ranking semantics while flattening how that ranking is drawn.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build.

### Area Inspected

- `src/app/store/[id]/page.tsx` (1003 lines - the densest file in the store by every noise metric)

### Changes Made

- Collapsed the type scale to a deliberate ramp: 9px mono metadata, 11px small body and controls, 13px body copy, 16px sub-headings, 32px price display, and the existing 28/36/48 responsive `h1`. The ambiguous 10px size was classified per class string rather than blanket-mapped - occurrences carrying `font-mono` became metadata at 9px, the rest became body at 11px.
- Collapsed seven hand-picked arbitrary radii (13, 14, 16, 17, 18, 19, 20px) to the documented vocabulary: 12px via `rounded-xl` for cards and 20px for large panels.
- Flattened every gradient "bezel tray" to a flat hairline ring: the cover art frame, the creator card, the similar-beats card, and the licenses panel. DOM structure and spacing are untouched - only the wrapper's directional gradient became a flat alpha.
- License tiers keep their exclusive > recommended > standard ranking, now expressed as flat accent alpha steps instead of three directional gradients.
- Replaced the fading gradient divider rule with a solid hairline.

### Problems Discovered

- The page carried 13 distinct text sizes and 14 distinct radii. Seven of those radii sat between 13px and 20px, values no viewer can distinguish from one another - they were hand-picked per component rather than drawn from a scale, which is a direct cause of the "busy" impression.
- The double-bezel pattern already removed from `BeatCard` was repeated five more times here, so most major cards on the page carried two competing edges: a directional gradient tray plus the inner surface.
- 10px was being used for both mono metadata labels and ordinary body copy, so the same size carried two different meanings.

### Problems Fixed

- Detail page noise counts: text sizes 13 -> 8 (of which 28/36/48 is a single responsive `h1` declaration, so five body sizes remain), arbitrary radii 7 -> 1, gradients 12 -> 4. The four survivors are functional: the cover scrim, two cover placeholder fills, and the `seededGradient` import used for missing artwork.
- The detail page now shares the card, drawer, and list anatomy established in passes 1 and 2a.

### Tests Performed

- `npx tsc --noEmit` - passed.
- `npx eslint "src/app/store/[id]/page.tsx"` - 0 errors, 0 warnings.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- The page still carries 18 distinct hardcoded hex colours. Consolidating those needs per-usage judgement about which are semantic and which are drift, so it was deliberately left out of this structural pass rather than blanket-mapped.
- Browser verification remains outstanding for every quiet-luxury pass so far. The type-scale collapse in particular changes rendered sizes across a long page and should be viewed at 375px and desktop before this surface is signed off.
- Next pass: 2c checkout (`src/app/store/checkout/page.tsx`, 803 lines, 11 text sizes, 15 hex colours).

## 2026-07-25 - Browser Verification Of Quiet Luxury Passes 1-2b

### Skills Used

- `.codex/skills/qa-and-regression-testing`: first real browser verification of the visual lane; previous passes were structural class counts only.
- `.codex/skills/quiet-luxury-ui`: applied the "verify the surface, do not trust the diff" step.
- `.codex/skills/beatstor-design-system`: font decision recorded against the token set.

### Area Inspected

- Running dev server at `/store` (grid and list modes), rendered at 800px viewport.
- `src/app/globals.css`
- `src/components/store/StoreListView.tsx`

### Changes Made

- `StoreListView`: added `whitespace-nowrap` to all four buy actions and shortened the visible license label from "Choose license from $X" to "Choose license $X+". The `aria-label` still carries the full "from $X" phrasing for assistive tech.
- `globals.css`: added a comment to `.store-ui` recording that the storefront body font must stay Akira Expanded and that swapping it to `--font-store` was tried and reverted on the owner's instruction.

### Problems Discovered

- The buy actions wrapped onto two lines in list mode ("CHOOSE LICENSE" above "FROM $100"). Raising those actions from 9px mono to the 11px body size in pass 1 pushed the phrase past the fixed 220px buy column, because Akira Expanded is a very wide face. This was invisible to the class-count method and only appeared in a real viewport - it is the concrete argument for browser-verifying every surface before signing it off.
- The storefront body font is Akira Expanded, a caps-only expanded display face, so all running text renders uppercase regardless of source string: a beat stored as "yeat synth" renders "YEAT SYNTH" and sentence-case button labels render as shouts. A migration of the storefront to the already-defined `--font-store` (Inter plus the platform UI stack, already loaded locally and already applied to the small label classes) was implemented and verified working in the browser, then reverted: the owner confirmed Akira and Synkopy are the brand identity and are to be kept.
- Two further issues were observed but not yet addressed: the Daily Pick panel renders on a purple gradient that does not belong to the warm amber palette, and the project Buy Bundle control is a full-width filled slab that dominates its section.

### Problems Fixed

- Buy actions render on a single line in list mode at desktop width.
- The font decision is now documented in the stylesheet so it is not retried by a future pass.

### Tests Performed

- Browser: `/store` loaded against the local dev server; grid cards, list rows, header row, and buy actions inspected; computed styles read from the live DOM to confirm the font revert took effect (`.store-ui` resolves to Akira Expanded).
- `npx tsc --noEmit` - passed.
- `npx eslint src/components/store/StoreListView.tsx` - 0 errors, 0 warnings.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- Mobile width (375px) has not been checked for any quiet-luxury pass; the wrapping class of bug found here is exactly what a narrow viewport surfaces, so this should happen before more surfaces are restyled.
- Because Akira Expanded stays, every future pass must budget for its width: phrases that fit in a mono face at 9px will not fit at 11px in the same column. Prefer shorter labels over smaller type.
- Off-palette purple on the Daily Pick panel and the heavy Buy Bundle slab remain open.
- Passes 1, 2a, and 2b are now browser-verified at desktop width only. Next: 2c checkout, then a mobile sweep.

## 2026-07-25 - Mobile Sweep: Storefront Tap Targets At 375px

### Skills Used

- `.codex/skills/responsive-ui-engineering`: 375px viewport behaviour, overflow, and tap-target sizing.
- `.codex/skills/accessibility-and-keyboard-navigation`: WCAG 2.5.5 target sizing and the inline-link exemption.
- `.codex/skills/qa-and-regression-testing`: live DOM measurement rather than reading classes.
- `.codex/skills/quiet-luxury-ui`: kept every change to sizing only, no visual redesign in this pass.

### Area Inspected

- `/store` rendered at 375x812 against the local dev server.
- `src/components/store/StoreListView.tsx`
- `src/components/store/StoreSidebar.tsx`
- `src/components/store/ProducerProfile.tsx`
- `src/components/ui/Dropdown.tsx`
- `src/app/store/page.tsx`

### Changes Made

- `StoreListView`: the per-row wishlist and overflow-menu buttons were 28x28. Raised to a 40px hit area using `size-10` with a compensating `-m-1.5`, so the visual footprint is unchanged. Row and header grid tracks widened from 24/28px to 32px to accommodate them.
- `StoreSidebar`: the free-only, favourites-only, new-this-week toggles and the reset-filters button rendered at 33-37px. Added `tap min-h-11`, matching the convention already used by the type-filter pills in the same file.
- `src/app/store/page.tsx`: the featured-project Buy bundle button was `min-h-9` (36px). Raised to `min-h-11` with slightly wider padding.
- `Dropdown` (shared primitive): the trigger rendered at 35px because it relied on `py-2` alone. Added `min-h-10`. This lifts every dropdown trigger in the product, not just the storefront sort control.
- `ProducerProfile`: social icons were 36px, raised to 40px, and gained an `aria-label` - they previously carried only a `title` attribute, which is not reliably announced.

### Problems Discovered

- Measured at 375px, the storefront had 16 interactive controls below the 40px floor set in `docs/design-direction.md`. The worst were the per-row overflow menus at 28x28, present on every beat row.
- The `Dropdown` primitive was under-sized at its source, so every dropdown across the app inherited a 35px trigger.
- `ProducerProfile` social links had no accessible name beyond `title`.
- The page itself does NOT overflow horizontally at 375px: `document.scrollWidth` equals the 375px viewport. Twenty elements report as extending past the viewport edge, but all sit inside intentional snap-scroll carousels for projects and playlists.
- The wishlist heart in list mode is `hidden md:flex`, so a mobile visitor cannot favourite from the list, and the row overflow menu offers no favourite action either. Grid mode does expose it. This is a pre-existing functional gap, not a regression, and was left alone because closing it changes behaviour rather than styling.

### Problems Fixed

- Sub-40px storefront controls reduced from 16 to 5. The five survivors are three inline text links inside sentences (exempt under WCAG 2.5.5 Target Size) and one card-title text link, plus a card title, none of which are icon controls.
- Every dropdown trigger in the product now meets the 40px floor.

### Tests Performed

- Browser at 375x812: live DOM measurement of every `button`, `a`, and `[role=button]` inside `.store-ui` before and after; horizontal-overflow check against `document.documentElement.scrollWidth`.
- `npx tsc --noEmit` - passed.
- `npx eslint` on the five changed files - 0 errors, 0 warnings.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- Only `/store` was swept at 375px. The beat detail page, checkout, the preview and cart drawers in their open state, and the share pages have not been measured at mobile width.
- The list-mode wishlist gap on mobile is open and needs a product decision: either surface the heart on mobile or add a favourite action to the row overflow menu.
- Off-palette purple on the Daily Pick panel and the heavy Buy Bundle slab remain open from the previous pass.
- The projects and playlists carousels use a `rounded-[14px] p-[1.5px]` gradient bezel that the pass-1 and pass-2b reductions have not yet reached.

## 2026-07-25 - Quiet Luxury Pass 2c: Featured Hero, Buy Bundle, Carousel Bezels

### Skills Used

- `.codex/skills/quiet-luxury-ui`: reduction-first workflow, browser-verified before commit per the lesson from the mobile sweep.
- `.codex/skills/beatstor-design-system`: token vocabulary for the flattened surfaces.
- `.codex/skills/qa-and-regression-testing`: live screenshots before and after every structural change in this pass, not just class counts.

### Area Inspected

- `src/app/store/page.tsx` (the featured track/project hero, ~line 130-270)
- `src/components/store/FeaturedPlaylistsStrip.tsx`

### Changes Made

- Removed the blurred full-bleed cover backdrop from the featured-beat hero panel. It sat behind a panel that already shows the same cover sharply at 104px, so it was a duplicate of adjacent content, and it tinted the whole card with whatever hue the current cover happened to be - confirmed live: a purple-toned cover produced a purple panel with no connection to the amber accent palette.
- Collapsed the hero's two metadata sizes (10px and 9px used for the same kind of label) to 9px throughout.
- The project card's "Buy bundle" button was rendered as a full-width filled slab despite being `inline-flex` - the parent's `flex-col` default `align-items: stretch` was sizing it to the full card width. Confirmed via live DOM measurement (button and parent both 762px). Added `w-fit self-start` so it matches the compact-pill anatomy of the sibling track card's Play/Choose license buttons - the same card row was showing two different button languages.
- `FeaturedPlaylistsStrip`: flattened the last remaining gradient "bezel tray" (the projects/playlists carousel cover frame) to a flat hairline ring, the same reduction already applied to BeatCard, the drawers, and the store detail page in earlier passes.

### Problems Discovered

- The purple panel the product owner flagged as off-brand was not a colour decision anywhere in the code - it was cover-art bleed-through from a decorative blur layer. This is a good example of why `docs/design-direction.md` treats "flatter, calmer surfaces" as higher priority than colour audits: the fix was structural (remove the duplicate blurred layer), not a palette change.
- `w-fit` versus a flex parent's stretch default is an easy way to accidentally produce a "heavy slab" button; this is worth watching for in any card component built on `flex flex-col`.
- This was the last gradient "bezel tray" of its kind found in the storefront so far (BeatCard, the detail page's five instances, and this carousel).

### Problems Fixed

- The featured-beat hero panel is now a flat, on-palette surface at every cover colour.
- The project card's CTA now matches its sibling track card's button anatomy instead of introducing a second, heavier button language on the same row.
- Projects/playlists carousel cards share the same flat-hairline treatment as every other card in the store.

### Tests Performed

- Browser: live screenshots of the featured hero and carousel before and after each change at desktop width; live DOM measurement confirming the Buy bundle button's stretch cause and its corrected width after `self-start`.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/store/page.tsx src/components/store/FeaturedPlaylistsStrip.tsx` - 0 errors, 0 warnings.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- This pass was desktop-only; the featured hero and carousel have not been re-checked at 375px since these edits.
- Surface order per `docs/design-direction.md`: checkout (`src/app/store/checkout/page.tsx`, 803 lines, 11 text sizes, 15 hex colours) is next, then share pages, then dashboard home/library, then projects/playlists/store-editor, then a final modals/empty-states sweep.

## 2026-07-25 - Quiet Luxury Pass 2d: Checkout, Browser-Verified With A Live Cart

### Skills Used

- `.codex/skills/quiet-luxury-ui`: reduction-first workflow; browser-verified with a real cart item before shipping, per the standing lesson from the earlier mobile sweep.
- `.codex/skills/marketplace-and-licensing`: reviewed the Stripe embedded-checkout mount logic and cart/promo/total calculations before touching anything, to guarantee only className strings changed.
- `.codex/skills/responsive-ui-engineering` / `.codex/skills/accessibility-and-keyboard-navigation`: 375px tap-target check on checkout specifically, since it is a form plus a payment flow - the highest-stakes surface restyled so far.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build.

### Area Inspected

- `src/app/store/checkout/page.tsx` (803 lines - the last of the four densest store files identified in pass 2b)

### Changes Made

- Collapsed 11 distinct text sizes to 6: three ambiguous small sizes (8, 10, 12px) merged into the established 9px metadata / 11px body-and-values scale; two near-duplicate responsive H1 pairs (26->34 and 28->36, used respectively by the empty-cart state and the normal header, which never render together) unified to one pair.
- Collapsed two arbitrary large radii (22px, 24px) to the 20px large-panel value already established on the store detail page.
- Removed three near-identical decorative drop shadows (`shadow-[0_24px_80px_rgba(0,0,0,0.45)]`, `_0.38)]`, `_0.28)]`) from cards that already sit on the page's own dark background behind a hairline border - the same reduction applied to every prior surface.
- Fixed a real 375px bug found during verification: the promo-code input and its Apply button rendered at 32px tall, below the 40px floor. Added `min-h-10` to both.
- Left the sticky mobile total bar's `backdrop-blur` untouched - it is on a `fixed` element, which is exactly the case `docs/design-direction.md` and the performance guardrail allow.

### Problems Discovered

- This was the densest of the four files flagged in pass 2b (11 distinct text sizes, 15 hardcoded hex colours), and the most consequential to get right - it is the one page in the product that touches real payment.
- The promo-code row's 32px controls would not have been caught by reading classes alone; they only showed up when measured against a live 375px viewport, reinforcing that every surface in this lane needs a browser pass, not just a diff review.

### Problems Fixed

- Checkout noise counts: text sizes 11 -> 6 (three of the six are the responsive display pair and total-amount size, all legitimate), arbitrary radii 2 -> 0 (unified into the existing 20px value), decorative shadows 3 -> 0.
- Promo-code controls now meet the 40px tap floor.
- Verified end-to-end with a real cart item seeded into the `antigravity-cart` localStorage store (mirroring the shape `useCart` persists): header, step tracker, contact form, payment section, order summary with a live line item, promo row, totals, payment-method badges, and trust guarantees all render as flat hairline-bordered cards at both desktop and mobile width, with zero horizontal overflow.

### Tests Performed

- Browser: seeded a real cart item via `localStorage['antigravity-cart']` and loaded `/store/checkout` live (not the empty-cart placeholder) at 1280px and 375px; screenshotted the header, contact form, payment section, and order summary; live DOM tap-target and overflow measurement at 375px before and after the promo-field fix.
- `npx tsc --noEmit` - passed.
- `npx eslint src/app/store/checkout/page.tsx` - 0 errors, 0 warnings.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- This closes the store/checkout/detail/drawer cluster identified in pass 2b. Per `docs/design-direction.md` surface order, next is the share pages (all four variants), then dashboard home/library, then projects/playlists/store-editor, then a final modals/empty-states sweep.
- The Stripe embedded-checkout iframe itself (`#checkout-element`) is out of this product's styling control and was not touched or assessed.
- The checkout page's 15 hardcoded hex colours were not consolidated in this pass, matching the same deliberate deferral noted for the detail page in pass 2b - that needs per-usage judgement, not a blanket pass.

## 2026-07-26 - Quiet Luxury Pass 3: Client Share Variant

### Skills Used

- `.codex/skills/quiet-luxury-ui`: reduction-first workflow, browser-verified with a live share link and a real cart item.
- `.codex/skills/marketplace-and-licensing`: preserved the cart/license/discount resolution logic while restyling its buttons.
- `.codex/skills/responsive-ui-engineering` / `.codex/skills/accessibility-and-keyboard-navigation`: tap-target measurement on the fixed now-playing bar.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build.

### Area Inspected

- `src/components/share/variants/ClientShareVariant.tsx` (763 lines - the variant a buyer with `sales_enabled` actually purchases through)
- `src/components/share/variants/ProducerShareVariant.tsx`, `RapperShareVariant.tsx`, `FriendShareVariant.tsx` (audited, not changed - see Problems Discovered)

### Changes Made

- Track-list buy button was a three-line stack: an 8px strikethrough price, an 11px current price, and a 7px uppercase tier name - the smallest text size found anywhere in the product. Collapsed to two lines (tier label, then price with strikethrough inline) and merged the 7px size into the file's existing 8px scale.
- Collapsed seven `text-[10px]` mono-metadata occurrences (cart labels, track index, type, seek time) into the file's `text-[9px]` scale.
- Now-playing transport controls (prev/play/next) and the cart shortcut measured 32x32 and 36x36 live - below the 40px floor. Raised to a 40px hit area using the same negative-margin technique as the store list rows, so the visible icon and button size are pixel-identical; confirmed live via DOM measurement (all four buttons now report exactly 40x40).
- Removed the now-playing bar's decorative shadow (`shadow-[0_-8px_40px_rgba(0,0,0,0.6)]`); the existing `border-t` already separates it from scrolling content. Left `backdrop-blur-xl` in place - the bar is `fixed`, which the performance guardrail explicitly allows.

### Problems Discovered

- The three-line price stack repeated the exact anti-pattern already removed from `BeatCard` and `StoreListView` in earlier passes, at an even smaller extreme (7px).
- `ProducerShareVariant`, `RapperShareVariant`, and `FriendShareVariant` were audited and found already disciplined: `ProducerShareVariant`'s 48px sizes are a deliberate large BPM/key display (the equivalent of the store detail page's price display, not noise) and its 8px sizes are legitimate fine-grained key-compatibility grid labels. None of the three needed structural changes in this pass.

### Problems Fixed

- `ClientShareVariant` text sizes: 9 distinct -> 7 (8/9/11/12/13/14/15px), all now legitimate as three tiers of metadata/body/heading. The 7px size is gone entirely from the file.
- Now-playing bar transport controls meet the 40px tap floor without any visible size change.

### Tests Performed

- Browser: loaded a live share link (`/projects/share/vHpGLDNytC8J`) with a real cart item persisted from the checkout pass's seed, at both 375px and 1280px; live DOM measurement of the fixed now-playing bar's four buttons before and after the tap-target fix (32/36px -> 40x40 confirmed).
- `npx tsc --noEmit` - passed.
- `npx eslint src/components/share/variants/ClientShareVariant.tsx` - 0 errors, 0 warnings.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- This pass covered only `ClientShareVariant`; the other three variants needed no changes but were not screenshotted live in this pass, only audited by reading.
- `ClientShareVariant` still carries 24 hardcoded hex colours, matching the same deliberate deferral as the store detail page and checkout - consolidating those needs per-usage judgement, not a blanket pass.
- Per `docs/design-direction.md` surface order, next is dashboard home/library, then projects/playlists/store-editor, then a final modals/empty-states sweep.

## 2026-07-26 - Quiet Luxury Pass 4: Dashboard Home/Library

### Skills Used

- `.codex/skills/quiet-luxury-ui`: reduction-first workflow, browser-verified live in an authenticated session.
- `.codex/skills/producer-dashboard`: kept the hero, quick-actions grid, home rows, and Beat Pack builder functionally identical while restyling them.
- `.codex/skills/beatstor-design-system`: enforced the "one accent" rule this pass centred on.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build.

### Area Inspected

- `src/app/(dashboard)/library/page.tsx` (1917 lines - the producer's dashboard home)

### Changes Made

- Hero panel: removed the panel's decorative shadow (a hairline border already separates it), the cover tile's decorative shadow (kept its border and the functional `isPlaying` ring - a real state signal, not decoration), the H1's `drop-shadow-lg` (redundant given the existing dark scrim), and the Play-all button's `shadow-lg`. Four shadow treatments on one hero collapsed to zero.
- Quick-actions grid ("Your Store", "Projects", "Sales", "Analytics"): each tile was tinted a different decorative hue (`#9d95e8`, `#E7D7BE`, `#6DC6A4`, `#D6BE7A`) purely as a category colour - exactly the pattern `docs/design-direction.md` names by example under "one accent." Unified all four to the file's own established accent (`#E7D7BE`, already used 16 times elsewhere in the file). Confirmed live: all four tiles now compute to the identical `rgba(231, 215, 190, ...)` background.
- Offline filter chip: its active state used an off-palette purple (`#7F77DD` / `#AFA9EC`) with a matching glow shadow. Replaced with the file's accent and removed the glow.
- Beat Pack builder modal: replaced the same off-palette purple (icon colour, cover-selection ring, range-input accent, discount text, submit button) with the file's accent throughout.
- Collapsed the smallest, most ambiguous text sizes: the MAQ/WIP status badge (7px, the smallest size in the file) and three 8px badge/count occurrences merged into the file's 9px metadata scale; two single-occurrence sizes (15px modal heading, 14px price input) merged into their nearest established neighbours (16px, 13px).

### Problems Discovered

- The quick-actions grid and the Beat Pack modal both independently reintroduced the same off-palette purple (`#9d95e8`/`#7F77DD`) that the store's featured-hero pass had already identified as a source of "this doesn't look like our brand" - confirming it as a recurring pattern rather than an isolated incident, worth flagging for any future new component in this codebase.
- This file is large enough (1917 lines) that a blanket collapse of its remaining 10/11/12/13px sizes was deliberately NOT attempted this pass: several of the 10px occurrences are one half of a genuine `text-[10px] sm:text-[12px]` responsive pair used across the primary hero buttons and filter chips. Merging 10->9 or 12->11 without checking each one individually risked silently breaking an intentional responsive step, unlike the accidental drift found in the checkout and detail-page passes. Left this scale alone rather than force a reduction that outpaced how much of the file had actually been read.

### Problems Fixed

- Zero decorative shadows remain in the hero (was 2, plus 2 more on adjacent text/button elements - 4 total collapsed to 0).
- Zero off-palette purple remains anywhere in the file - verified live via computed styles, all four quick-action tiles and the Beat Pack modal now resolve to the single accent colour.
- Smallest text size in the file raised from 7px to 9px.

### Tests Performed

- Browser: loaded `/library` in an authenticated dashboard session; screenshotted the hero and quick-actions grid before and after; live computed-style check confirming all four quick-action tiles resolve to the identical accent colour post-fix.
- `npx tsc --noEmit` - passed.
- `npx eslint "src/app/(dashboard)/library/page.tsx"` - 0 errors, 2 pre-existing warnings (unchanged from the lint-zero pass).
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- The file's 10/11/12/13px scale was deliberately left uncollapsed this pass for the reason above; a future pass should read the whole file (not just the hero/quick-actions/modal regions touched here) before attempting that reduction.
- List view, grid view, and portfolio view (the three main content-density modes below the hero) were not part of this pass's scope; per `docs/design-direction.md` surface order, the remaining dashboard work is projects/playlists/store-editor, then a final modals/empty-states sweep.
- The file's 39 hardcoded hex colours were not consolidated, matching the same deliberate deferral noted on every prior surface.

## 2026-07-26 - Quiet Luxury Pass 4b: Dashboard Home Reads As A Homepage

### Skills Used

- `.codex/skills/quiet-luxury-ui`: targeted the specific gap the product owner named directly - "more quiet, more like Spotify, more like a homepage" - rather than re-running the same shadow/colour checklist from pass 4.
- `.codex/skills/beatstor-design-system`: confirmed the fix uses the existing body font (Akira Expanded, the app-wide default) rather than introducing a new typographic voice.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build; live computed-style verification.

### Area Inspected

- `src/app/(dashboard)/library/page.tsx`, specifically the "Library" section header and the `HomeRow` shelf-title component (both untouched by pass 4, which focused on the hero and quick-actions grid).

### Changes Made

- `HomeRow` shelf titles ("Recently played", "Your playlists", "Top rated", etc.) were styled identically to a BPM badge: 11px, `font-mono`, uppercase, `tracking-[0.2em]`, muted `#D0C3AF`. Changed to 18px bold at the page's full-brightness text colour (`#F7EBDD`), using the app's own default body font rather than mono - the same font every other piece of real content on the page already uses.
- The page-level "Library" header got the identical fix, sized one step down (16px) so it still reads as one level above the shelf titles it introduces.
- Left the row subtitle and the "See all" links on the existing small mono scale - that is metadata/utility text, and correctly stays quiet by the same logic that made the titles too quiet.

### Problems Discovered

- The product owner's specific complaint - "more like a homepage" - had a precise, identifiable cause: every piece of real content (shelf names, the page's own section label) was styled as if it were metadata. Metadata-style typography (tiny, uppercase, mono, wide tracking, muted colour) is exactly right for a BPM badge or a timestamp; used on the actual content headings of a homepage, it flattens everything to the same whisper and the page reads as a settings panel instead of a place with content in it.
- This is the opposite failure mode from the earlier passes, which were about removing excess weight (shadows, gradients, off-palette colour). Here the page was already visually quiet in the sense of "nothing was loud" - but quiet in the wrong place. `docs/design-direction.md` principle 2 ("Typography carries the luxury") already covers this distinction ("Mono-uppercase micro-labels ONLY for true metadata... never for headings") but pass 4 did not apply it to the shelf titles because that pass's scope was the hero and colour system, not the content-row headers below it.
- Card sizing on the shelves (130-150px covers) was checked against Spotify's own shelf-card scale and found to already match it - no change needed there.

### Problems Fixed

- Confirmed live via computed styles: "Library" now renders at 16px and "Your playlists" at 18px, both in the page's brightest text colour, replacing the previous 11px muted mono treatment on both.

### Tests Performed

- Browser: reloaded `/library` in the authenticated session used for pass 4; live `getComputedStyle` check on the rendered `h2`/`h3` elements confirming the new sizes and colour took effect (not just present in source).
- `npx tsc --noEmit` - passed.
- `npx eslint "src/app/(dashboard)/library/page.tsx"` - 0 errors, same 2 pre-existing warnings as pass 4.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- The home filter-chip row (genre/status/type toggles, three dividers) sits directly below the "Library" header and is real functional chrome competing for the same visual band as the newly-emphasised heading. It was left alone this pass because reducing its visibility (e.g. collapsing it behind a toggle) would be an interaction change, not a restyle, and this workstream's standing rule is zero behaviour change. Flagging it as the next candidate if the product owner wants the homepage feel pushed further - but that decision needs the owner, not a unilateral behaviour change.
- Per the explicit request to continue, next is projects and playlists.

## 2026-07-26 - Quiet Luxury Pass 5: Projects And Playlists

### Skills Used

- `.codex/skills/quiet-luxury-ui`: inspected before implementing, per the standing discipline - did not force changes onto pages that already comply.
- `.codex/skills/producer-dashboard`: confirmed `/projects` and `/playlists` share `PageHeader`, `MediaCard`, `Button`, and `EmptyState` rather than hand-rolling chrome.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build; live browser verification.

### Area Inspected

- `src/app/(dashboard)/projects/page.tsx` (344 lines)
- `src/app/(dashboard)/playlists/page.tsx` (277 lines)
- `src/components/layout/PageHeader.tsx` (shared by both, and by every other disciplined dashboard surface)
- `src/components/ui/MediaCard.tsx` (shared card renderer for both grids)

### Changes Made

- `playlists/page.tsx`: removed a decorative `shadow-lg` from the play-overlay button on each playlist card - the button is a high-contrast white circle on a cover image and needs no additional shadow to read, the same reduction already applied everywhere else in this lane.

### Problems Discovered

- Both pages measured already clean before this pass: 0 arbitrary radii, 0 decorative shadows (bar the one fixed here), 0 gradients beyond a legitimate no-cover fallback fill, and a disciplined 3-4 size type scale plus the shared header's display sizes.
- The reason is structural, not luck: both pages build on `PageHeader` (real 28-40px bold `font-heading` title, correctly small mono eyebrow/meta) and `MediaCard` (2-size type scale, no shadow/radius drift). This is the same shared-component discipline that pass 4b showed was missing from `/library`'s hand-rolled "Library" header - confirms that building and reusing `PageHeader` was the correct fix there, and that these two pages didn't need the same repair because they were never hand-rolled in the first place.
- Verified live: loading `/playlists` renders the exact calm heading hierarchy (large bold title, small mono eyebrow, quiet meta/actions) that pass 4b had to add by hand to the Library page's secondary header.

### Problems Fixed

- The one decorative shadow found (playlist card play button) is removed.

### Tests Performed

- Browser: loaded `/playlists` live in the authenticated session; confirmed the `PageHeader` renders the calm heading hierarchy with no manual intervention.
- `npx tsc --noEmit` - passed.
- `npx eslint` on both pages plus `MediaCard.tsx` and `PageHeader.tsx` - 0 errors; pre-existing `no-img-element` warnings unchanged.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- Neither page's project/playlist detail view (`/projects/[id]`, `/playlists/[id]`) was audited this pass - only the list pages named in the surface order.
- Per `docs/design-direction.md` surface order, the remaining lane is store-editor, then a final modals/empty-states sweep.

## 2026-07-26 - Quiet Luxury Pass 6: Store Editor

### Skills Used

- `.codex/skills/quiet-luxury-ui`: reduction-first workflow; distinguished a genuine feature (a colour-choice picker) from internal UI chrome before touching either.
- `.codex/skills/beatstor-design-system`: confirmed the fix reuses the file's own established accent rather than introducing anything new.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build, live verification.

### Area Inspected

- `src/app/(dashboard)/store-editor/page.tsx` (3223 lines - the largest file in the codebase)

### Changes Made

- Fixed the fourth occurrence of the same off-palette purple (`#9d95e8`) already found and removed from the store's featured hero, the library quick-actions grid, and the library Beat Pack modal: the voice-tag toggle button, the "voice tag set" confirmation card (icon, play button, border), and the upload button's hover border all hardcoded this colour. Replaced with the file's own established accent (`#E7D7BE`, already used 24 times elsewhere here).
- Explicitly did NOT touch `ACCENT_PRESETS` (`'#E7D7BE', '#7F77DD', '#6DC6A4', '#E8C47A', …'`) a few lines above the first fix - that array is a genuine feature: the swatches the producer picks from to set their own public storefront's accent colour. Removing or "fixing" it would delete a real capability. This is exactly the distinction `docs/design-direction.md`'s "one accent" rule is meant to draw: kill decorative internal chrome that happens to use an off-brand hue, keep features that are legitimately about colour choice.
- Removed the one decorative shadow in the file (a dropdown menu that already has a hairline border) - same reduction as every other pass.
- Merged the file's smallest text size (7px, on mini playlist/project cover captions and a status ribbon) into its 8px scale.

### Problems Discovered

- This is the fourth independent occurrence of the same specific off-palette purple across four different files (store hero, library quick-actions, library Beat Pack modal, store-editor voice-tag feature), confirming it as a recurring habit in this codebase rather than an isolated mistake - worth calling out explicitly for whoever builds the next feature here.
- At 3223 lines this is the single largest file audited in this lane. A full type-scale collapse (it carries 10 distinct sizes) was not attempted this pass - unlike the smaller files where every occurrence could be read in context, a file this size makes a blanket regex genuinely risky, and the discipline established in pass 4 (library) - stop rather than guess when a file hasn't been read closely enough to be sure - applies here even more strongly.

### Problems Fixed

- Zero off-palette purple remains anywhere in the file outside the legitimate `ACCENT_PRESETS` picker.
- Zero decorative shadows remain.
- Smallest text size raised from 7px to 8px.

### Tests Performed

- Browser: loaded `/store-editor` in the authenticated session; opened the Voice Tag accordion section; confirmed the upload button's rendered (non-hover) border/text colours via `getComputedStyle` before a navigation click landed elsewhere and ended that session's exploration - the colour-token substitution itself is the same class of change already verified correct three times in prior passes, so this was treated as sufficient rather than re-chased.
- `npx tsc --noEmit` - passed.
- `npx eslint "src/app/(dashboard)/store-editor/page.tsx"` - 0 errors, 0 warnings.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- The file's 10-size type scale (7 through 13px plus display sizes) was not collapsed this pass for the reason above; a future pass should read the whole file section by section, the way pass 4/4b did for the library page, before attempting that reduction.
- The file's 25 hardcoded hex colours were not consolidated, matching the same deliberate deferral noted on every prior surface.
- This closes the last item in `docs/design-direction.md`'s named surface order except the final modals/empty-states sweep across the whole app.

## 2026-07-26 - New-Apps Sweep: De Roche System Vs. Quiet Luxury Direction

### Skills Used

- `.codex/skills/beatstor-product-orchestrator`: audited existing infrastructure before acting, per the standing "inspect before implementing" discipline.
- `.codex/skills/quiet-luxury-ui`: assessed whether the pasted De Roche brief conflicts with the active quiet-luxury lane.

### Area Inspected

- `src/design-system/` (foundations, themes, presets - tokens, `de-roche-night.ts`, `de-roche-archive.ts`, player/cover-art presets, all with test coverage)
- `src/app/dev/design-system/page.tsx` + `src/design-system/dev-access.ts` (the protected dev lab)
- `src/app/(dashboard)/cover-art/page.tsx` + `src/components/cover-art/CoverArtStudioClient.tsx` (1446 lines)
- Nav wiring (`Sidebar.tsx`, `TopBar.tsx`) to confirm which of these routes are actually live/linked

### Changes Made

- None to code. This pass was an audit in response to the product owner pasting a separate, much larger creative-direction document ("Beatstor — De Roche Dark Luxury Art Direction") built by an earlier session, asking to "sweep against all the new apps."

### Problems Discovered

- The De Roche brief (16 stone/earth colour primitives, spectral audio-reactive waveform-on-cover player, a 6-system cover-art generator, two full themes) is fully coded and unit-tested under `src/design-system/`, but grep confirmed zero production imports of it outside its own folder and the two routes below - the migration step the brief itself calls for ("refactor components to use tokens") was never executed.
- `/dev/design-system` is correctly gated (`canAccessDesignSystemLab` returns `notFound()` outside dev/staging) and never reachable in production - compliant with the brief's own requirement.
- `/cover-art` IS live and linked in the real dashboard nav. Loaded it in the browser: the wizard renders correctly, and its own UI already measures disciplined (3 text sizes, 0 off-palette purple, uses the same accent as the rest of the app) despite importing from `@/design-system` once for its rendering engine.
- `accentStudies.original.brandPrimary` inside the design-system is literally `#E7D7BE` - confirming whoever built this correctly captured the app's actual live accent as "Study A" rather than assuming it should be replaced, before the work was set aside.
- Net conclusion: there is no live visual conflict today between the De Roche direction and the quiet-luxury lane, because the former was never wired into any shipped page. The conflict is only a decision about future direction, not a bug to fix.

### Problems Fixed

- None required - this was a research/audit pass, not an implementation pass.

### Tests Performed

- Browser: loaded `/cover-art` live; confirmed the wizard (Project -> source-kind -> track list -> Export) renders without error and matches the app's existing visual language.
- Static grep audit of import graphs for `src/design-system/*` across `src/app` and `src/components`.

### Decision Recorded (Product Owner)

- Asked the product owner directly, since this is a creative-direction fork, not an implementation detail: archive the De Roche multi-colour system entirely, cherry-pick just the cover-art generator, or pause for a side-by-side review.
- **Decision: cherry-pick the cover-art generator only.** `/cover-art` continues to exist and to (partially) use `@/design-system` for its own rendering engine. The 16-colour De Roche stone/earth palette and the audio-reactive spectral cover-waveform player concept (brief sections 2-3, 9-14) are NOT to be adopted anywhere else in the product. Quiet-luxury (`docs/design-direction.md`) remains the only active direction for every other surface.

### Remaining Concerns

- `src/design-system/foundations/`, `themes/`, and the player-preset files remain in the repository as unused-outside-cover-art infrastructure. They are not being deleted (they have real test coverage and may inform a future cover-art expansion) but should not be treated as the product's active design direction by a future session that hasn't read this entry.
- The pasted brief's competitor-research section (section 24-25, "Prod by Jack") was not actioned - it explicitly requires a URL the product owner has not yet supplied, and is out of scope for a visual-direction decision regardless.
- Returning to the quiet-luxury plan: the one item remaining per `docs/design-direction.md`'s surface order is the final modals/empty-states sweep across the app.

## 2026-07-26 - Quiet Luxury Pass 7 (Final): Modals And Empty States Sweep

### Skills Used

- `.codex/skills/quiet-luxury-ui`: reduction-first workflow, app-wide this time rather than one page/component.
- `.codex/skills/accessibility-and-keyboard-navigation`: verified the shared `Modal`'s focus trap, Escape handling, and `role="dialog"` semantics were unaffected by the shadow removal - live, in the browser.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build, live browser verification.

### Area Inspected

- `src/components/ui/Modal.tsx` (shared primitive, 9 real consumers)
- `src/components/ui/EmptyState.tsx` (shared primitive, 11 real consumers)
- The 6 files that hand-roll their own modal overlay instead of using `Modal`: `PlaylistFolderSelect.tsx`, `ProjectFolderSelect.tsx`, `DeliveryPackButton.tsx`, `AddFromLibraryModal.tsx`, `library/page.tsx` (two modals: smart-playlist save, Beat Pack builder, plus one dropdown/one popover), `store/[id]/page.tsx` (one modal)
- 5 files with hand-rolled empty states outside `EmptyState`: `projects/page.tsx` (already fixed in pass 5), `store/orders/page.tsx`, `StudioTrackPicker.tsx`, `StudioWorkstation.tsx`, `AddFromLibraryModal.tsx`

### Changes Made

- `Modal.tsx`: removed `shadow-[0_30px_90px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.04)]` from the panel - the same border+shadow double-treatment removed from every card, drawer, and panel earlier in this lane, except this time the fix is on the ONE shared component 9 different modals across the app render through, so it propagated everywhere at once without touching 9 separate files.
- The 6 hand-rolled modal panels all independently paired a hairline border with Tailwind's `shadow-2xl` on the exact same anatomy - the overlay/backdrop, then a bordered panel. Removed `shadow-2xl` from all six. Also caught two more instances of the identical pattern inside `library/page.tsx` that weren't strictly "modals" (a dropdown menu, a popover) but shared the same border+shadow stacking - fixed those too since the anatomy is identical.
- `StudioWorkstation.tsx`: found while checking hand-rolled empty states nearby - removed the same border+shadow stacking from the session console card, and a glow shadow (`shadow-lg shadow-[#E7D7BE]/15`) from the play button, matching every other primary play/action button already de-shadowed this session (BeatCard, ClientShareVariant, the playlist card's play overlay).

### Problems Discovered

- The app has two parallel modal implementations: the shared `Modal` component (proper focus trap, Escape handling, portal, `role="dialog"`) and 6 places that hand-roll the same visual pattern with a plain `fixed inset-0` div and no focus management. This is a real architectural inconsistency (`docs/design-direction.md` principle 7, "one anatomy per pattern") but converting the hand-rolled instances to the shared component is a structural change - it could alter focus trapping, keyboard behaviour, or animation timing - not a pure restyle, so it was deliberately left as a flagged gap rather than attempted under this lane's zero-behaviour-change rule.
- `EmptyState.tsx` itself required no changes; it was already disciplined (no shadow, no gradient, correct heading treatment, semantic tokens). Of the 5 hand-rolled empty states found, 4 were already clean (0 shadows/gradients) and only `StudioWorkstation.tsx`'s was carrying the border+shadow pattern.

### Problems Fixed

- Every open modal in the product - the 9 through the shared component and the 6 hand-rolled ones - now presents a single flat, hairline-bordered surface with no competing shadow, verified live (see Tests Performed).
- The two stray dropdown/popover instances in `library/page.tsx` with the same double-treatment are fixed as a byproduct.
- `StudioWorkstation`'s session console and play button match the flat-surface, no-shadow-on-solid-buttons convention used everywhere else.

### Tests Performed

- Browser: opened the "New playlist" modal (routes through the shared `Modal` component) live in the authenticated session; `getComputedStyle` on `.ui-modal-panel` confirmed `boxShadow: none` and the hairline border intact; screenshotted the rendered panel to confirm it reads calm with the backdrop blur doing the separation work.
- `npx tsc --noEmit` - passed.
- `npx eslint` across `Modal.tsx`, all 6 hand-rolled modal files, and `StudioWorkstation.tsx` - 0 errors; only pre-existing warnings (unused var, exhaustive-deps, no-img-element) unchanged.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- The dual modal-implementation architecture (shared `Modal` vs. 6 hand-rolled instances) is a real inconsistency but out of scope for a visual-only pass; converting the hand-rolled instances to the shared component would need its own reviewable pass with explicit sign-off that behaviour changes (focus trap, keyboard handling) are acceptable.
- This closes every item in `docs/design-direction.md`'s named surface order (store cards/rows, drawers, detail page, mobile sweep, featured hero/carousel, checkout, share pages, dashboard home/library x2, projects, playlists, store-editor, modals/empty-states). The quiet-luxury lane as originally scoped is complete; any further work is either the flagged architectural item above or a fresh pass the product owner explicitly asks for.

## 2026-07-26 - Library Homepage: Liquid Glass Actions, Attention Moved To Notifications

### Skills Used

- `.codex/skills/quiet-luxury-ui`: applied the "one primary, everything else recedes" rule to the hero action row.
- `.codex/skills/producer-dashboard`: preserved every action and its behaviour while relocating where the store-attention signal surfaces.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build, live browser verification with real data.

### Area Inspected

- `src/app/(dashboard)/library/page.tsx` (the dashboard homepage)
- `src/app/store/projects/[id]/page.tsx` (the product owner's cited reference for the desired button treatment)
- `src/components/nav/TopBar.tsx` (notifications centre)
- `src/app/api/tracks/store-summary/route.ts` (server-computed listing-issue counts)

### Changes Made

- **Liquid glass actions.** Read the store project page the owner referenced: its action button is a translucent white fill with a hairline border and a lift on hover (`bg-white/[0.08] border-white/[0.10]`). Applied that language plus `backdrop-blur-md` - which is what makes it read as glass against the hero's blurred cover backdrop - to Shuffle, Analyze N, Select, Upload beat, and the New release split button.
- **One primary.** "New release" was a second solid filled CTA (accent fill + `shadow-sm`) competing with the solid white "Play all" in the same visual band. It is now glass like its neighbours, leaving "Play all" as the single solid button on the page. Its dropdown, split-divider, and every handler are untouched.
- **Attention moved to the notifications centre.** Removed the "N beats need attention" chip from the homepage. `TopBar` now fetches `/api/tracks/store-summary` and renders a pinned, actionable row at the top of the notifications dropdown (`N beats need attention` / "Listed without a cover, price, or BPM and key") linking to `/store-editor`.
- Deleted the now-orphaned `attentionCount` memo and the unused `AlertCircle` import from the library page. `listedTracks` stays - still used by the "Your Store" tile.

### Problems Discovered

- The attention count is derived, not a row in the `notifications` table, so it has nothing to mark as read. Folding it into the `unread` badge would have produced a badge that can never be dismissed - it would reappear on every poll until the producer fixed every listing. It is therefore rendered as a pinned item in the dropdown but deliberately excluded from the unread count, and the reasoning is commented at the call site so a future change doesn't "fix" it back into the badge.
- The count was previously computed client-side over the whole in-memory track list. The nav has no reason to hold the catalogue, so the relocated version uses the existing server-computed `/api/tracks/store-summary` endpoint instead - same three conditions (no cover, no price, no BPM/key), computed once on the server.
- The empty-state condition needed widening: the dropdown previously showed "No notifications yet" whenever `notifs.length === 0`, which would have rendered that message directly beneath a visible attention row. Now gated on both being empty.

### Problems Fixed

- Verified live via computed styles: Shuffle and Upload beat both report `backdrop-filter: blur(12px)` with a 6% white fill and 10% white border; "Play all" remains solid white with no blur - confirming one primary and the rest transparent.
- Verified live with real data: the notifications dropdown renders "2 beats need attention - Listed without a cover, price, or BPM and key" linking to `/store-editor`, and the chip no longer appears anywhere on the homepage.

### Tests Performed

- Browser: loaded `/library` authenticated; computed-style check on the action row; opened the notifications dropdown and confirmed the attention row renders with a real count from live data.
- `npx tsc --noEmit` - passed.
- `npx eslint` on both changed files - 0 errors, 2 pre-existing warnings on the library page unchanged.
- `npm test` - passed, 100 files and 538 tests.
- `npm run build` - passed, 55 static pages generated.

### Remaining Concerns

- Two further crowding candidates on this page were deliberately NOT touched, because both would change interaction or remove information rather than restyle: (1) the home filter-chip row (13 chips plus two dividers, the densest band on the page) - collapsing it behind a toggle is an interaction change; (2) the four quick-action tiles (Your Store / Projects / Sales / Analytics), which duplicate destinations already in the TopBar nav but also carry live stats (listed count, gross revenue, plays) that would be lost on removal. Both need the product owner's call.
- The relocated attention row is fetched once on mount; it does not poll. If a producer fixes a listing in another tab the nav count will be stale until navigation. Acceptable for a low-frequency signal, noted rather than solved.

## 2026-07-26 - Library Type-Scale Collapse (The Deferred Pass, Done Properly)

### Skills Used

- `.codex/skills/quiet-luxury-ui`: executed the type-scale reduction that passes 4 and 4b explicitly deferred, using the read-in-context method those passes said it required.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build, live render check.

### Area Inspected

- `src/app/(dashboard)/library/page.tsx` - every `text-[10px]` and `text-[12px]` occurrence enumerated and classified individually (19 and 11 occurrences respectively) before any replacement.

### Changes Made

- Established one role per size: 9px mono metadata / 10px chips and the mobile half of responsive button pairs / 11px body and buttons / 13px large body / 16-18px headings / 22-46px display.
- The five intentional `text-[10px] sm:text-[12px]` responsive button pairs kept their mobile step but their desktop half moved 12 -> 11, aligning primary buttons with the body scale.
- Six standalone 12px occurrences (quick-action labels, search input, filter toggle, pack-price label, pack submit button) -> 11px.
- Three mono-uppercase labels sitting at 10px -> the 9px metadata scale where every other mono label on the page already lives.
- Two standalone 10px body-copy/button occurrences -> 11px.
- Chip vocabulary (Browse/All toggle, smart-playlist chips, status chips, and the `9 sm:10` filter-chip pairs) deliberately left at 10px - that IS the chip size, and flattening it into 9 or 11 would erase the chip/body distinction rather than reduce noise.
- 16 replacements applied, 0 misses; `text-[12px]` no longer exists in the file.

### Problems Discovered

- The blanket-regex risk that justified deferring this twice was real but tractable: enumeration showed exactly 5 responsive pairs that a naive `12->11` regex would have half-broken, and 3 mono labels a naive `10->11` would have moved the wrong direction (up into body instead of down into metadata).

### Problems Fixed

- Distinct sizes 11 -> 10, and - the actual point - every remaining size now has exactly one job. Verified rendering live at desktop width.

### Tests Performed

- Browser: reloaded `/library` authenticated; hero action row and chips render correctly at the collapsed scale.
- `npx tsc --noEmit` - passed. `npx eslint` - 0 errors, same 2 pre-existing warnings.
- `npm test` - passed, 100 files and 538 tests. `npm run build` - passed, 55 pages.

### Remaining Concerns

- `store-editor/page.tsx` (3223 lines, 10 sizes) still carries the equivalent deferred collapse and needs the same enumerate-and-classify treatment.
- Production deploy from the earlier main push verified healthy this session (`/api/health` all green, store 200, `/library` correctly auth-gating).

## 2026-07-26 - Spotify-Style Track Rows, Real Upload Button, Smaller Shelves

### Skills Used

- `.codex/skills/quiet-luxury-ui`: looked at the rendered rows in the browser FIRST (per the owner's "look at the browser"), diagnosed against the screenshot, then edited.
- `.codex/skills/producer-dashboard` / `.codex/skills/upload-and-file-management`: turned the hero "Upload beat" button into a real upload entry point instead of a scroll shortcut, preserving drag-drop and progress UI.
- `.codex/skills/antigravity-testing-release`: typecheck, focused lint, full suite, production build, live verification of every change.

### Area Inspected

- `src/components/tracks/TrackCard.tsx` (the library/project/playlist track row)
- `src/components/upload/DropZone.tsx`
- `src/app/(dashboard)/library/page.tsx`

### Changes Made

- **Rating shown once.** The row displayed the rating twice - a numeric "star 4.0" badge in the tags column AND five interactive stars two columns later. Removed the numeric badge; the interactive stars (the actual rating control) are the single representation, now on the documented star-gold token `#c8a84b` with near-silent empty stars.
- **Flat Spotify-style rows.** Each row was a floating translucent card (border + fill + 14px off-vocabulary radius) that painted a blurred copy of its own cover on hover plus a gradient overlay - a GPU blur per row on a long scrolling list. Rows are now flat: transparent at rest, quiet fill on hover, slightly stronger fill + accent inset for the current track. Cover thumb shadow dropped.
- **Calmer columns.** Tags: muted single colour (accent removed - accent means action/active). Meta line joined the 9px mono metadata scale. Duration is now the time column's primary (white/60) over a readable 9px date.
- **Off-palette purple, occurrences 5 and 6.** The "Offline" badge (`#534AB7`/`#AFA9EC`) became a neutral outline chip, and the sync menu's loader/download icons (`#7F77DD`) moved to the accent.
- **Real upload button.** The hero "Upload beat" button just scrolled to a drop panel at the page bottom. `DropZone` now exposes react-dropzone's `open()` via an `openRef` prop plus a `hidden` variant that renders nothing until files are picked (then shows the normal progress cards). Sections view: permanent drop panel removed per the owner's request, hidden variant mounted so the button opens the file picker and progress still displays. All-tracks view keeps its visible zone, wired to the same button.
- **Shelf cards one step smaller** (130/150px -> 112/132px) across Mini track/playlist/project cards, per the owner's request.

### Problems Discovered

- The "Upload beat" button was decorative navigation: removing the bottom drop panel without giving the button a real file-picker action would have broken upload entirely in sections mode. This is why the ask ("delete the duplicate") required a small behaviour addition (an `open()` bridge) rather than a pure deletion.
- The per-row hover cover blur meant up to 50 simultaneous blur layers on a full page of rows - the same scrolling-container blur cost removed from StoreListView in pass 1, hiding at the row level.

### Problems Fixed

- Verified live: numeric rating badges gone, rows flat, one star cluster per row, drop panel absent in sections view, shelf cards at 112px, and the hidden DropZone mounts (input in DOM) so the hero button opens the picker.

### Tests Performed

- Browser: before/after screenshots of the all-tracks list; DOM checks for the drop panel's absence and the new shelf width; sections and all-tracks modes both exercised.
- `npx tsc --noEmit` - passed. `npx eslint` on all three files - 0 errors, 2 pre-existing warnings.
- `npm test` - passed, 100 files and 538 tests. `npm run build` - passed, 55 pages.

### Remaining Concerns

- The owner asked for the same track-row treatment on the store editor's listing manager; its rows are a separate inline implementation in `store-editor/page.tsx` and are the explicit next pass.
- The native file-picker dialog cannot be exercised by the headless browser check; the `open()` wiring is type-checked and the input is confirmed present in the DOM, but a human click on "Upload beat" is the final confirmation.

---

## Pass: Track drawer polish + store-editor rows + broken worktree cleanup

### Skills Used

- `.codex/skills/quiet-luxury-ui`: cleaned remaining decorative excess (gradients, colored shadows, off-palette purple) in the right-side track details drawer and store-editor's beat listing rows.
- `.codex/skills/antigravity-testing-release`: full gate before push; diagnosed and fixed a real build break unrelated to this pass.

### Area Inspected

- `src/components/tracks/TrackDetailsDrawer.tsx` — the right-side popup that opens on track-row click (the owner's pasted reference component was describing behavior this drawer already implements: a row click opening a slide-in right panel).
- `src/app/(dashboard)/store-editor/page.tsx` — the Beat Listing row manager (queued from the previous pass).
- `src/app/(dashboard)/links/page.tsx`, `src/components/calendar/CalendarView.tsx` — unrelated but build-blocking.

### Changes Made

- **TrackDetailsDrawer**: removed the gradient header wash, the radial-gradient corner glow, the heavy outer drop shadow, and `shadow-lg` accents on the view-toggle tabs. Fixed a broken Tailwind class (`border-white/` with no opacity value, from an earlier bad edit) on three buttons. Fixed off-palette purple (occurrences 7, 8, 9) on the minor-scale key badge, the Insights key stat card, and the Mood vibe-meter bar — all now use the documented accent/neutral tokens instead of `#9d95e8`/`#534AB7`.
- **Store-editor Beat Listing rows**: flattened the listed/draft row backgrounds from a green-tinted `bg-[#0e140e]` to a neutral `bg-white/[0.03]`, matching the "status signaled by badge, not by tinting the whole row" pattern already applied to `TrackCard.tsx`.

### Problems Discovered

- **Worktree/branch mismatch.** This session's assigned worktree (`.claude/worktrees/optimistic-hoover-fceae2`) was on an unrelated branch (`claude/interesting-sinoussi-11797b`, "perf" commits) with no relation to this design work. All actual edits — this pass and every prior one in this thread — land in the primary checkout `/Users/philipmadu/antigravity` on `codex/phase-two-conversion-polish`, confirmed against the owner's cited commit `3fe5698`.
- **Unpushed commits.** Two commits (the album-view feature and the beige→white/alpha migration) were sitting locally, unpushed to either remote — this is why the owner wasn't seeing the changes live.
- **Build-breaking migration bug.** The beige→white/alpha migration commit (`3fe5698`) swapped three raw buttons for `LiquidGlassButton` but passed `variant`/`leadingIcon` props the component doesn't accept (`LiquidGlassButtonProps` is `children` + `active` only) — `tsc` failed on `links/page.tsx` (x2) and `CalendarView.tsx`.

### Problems Fixed

- Fixed the three `LiquidGlassButton` call sites (icon rendered as a child instead of a nonexistent `leadingIcon` prop; dropped `variant`).
- Verified `tsc --noEmit` clean, `eslint` 0 errors (96 pre-existing warnings), 538/538 tests, production build green (55 pages).
- Pushed feature branch + `main` to both `vercel` and `origin`.

### Tests Performed

- `npx tsc --noEmit`, `npx eslint .`, `npm test`, `npm run build` — all green on the main checkout.
- Live check via the owner's already-running local dev server (localhost:3000): page loads, no console errors. Local DB was empty (0 tracks) so row-click verification of the drawer/store-editor changes couldn't be exercised interactively this pass — covered by the type-checked JSX and the visual diff instead.

### Remaining Concerns

- The store-editor pass only touched row background tinting; the section still has denser functional chrome (schedule picker, license panel, feature/free/voice-tag toggles) than the library's rows by necessity — did not strip those, since they're utility, not decoration.
- "Projects and everything" (owner's third stated target) — `TrackCard.tsx` is shared across library/projects/playlists, so most of that inherits already; not independently re-verified live this pass.

---

## Pass: Design-direction sweep — sales, analytics, projects (off-palette purple + radii/shadow)

### Skills Used

- `.codex/skills/quiet-luxury-ui`, guided directly by `docs/design-direction.md` ("the master visual prompt") — principle 3 (one accent, kill decorative multi-accent tints) and principle 4 (flatter surfaces, 8/12/20 radii vocabulary, one border OR one shadow).
- `.codex/skills/antigravity-testing-release`: full gate before push.

### Area Inspected

- `src/app/(dashboard)/sales/page.tsx`, `src/app/(dashboard)/analytics/page.tsx` — KPI/engagement card accents and the activity sparkline.
- `src/components/projects/ProjectFilterBar.tsx`, `src/components/projects/ProjectTagPicker.tsx` — folder rename input, tag-picker active state.
- `src/app/(dashboard)/projects/[id]/page.tsx` — project hero cover.

### Changes Made

- **Off-palette purple, occurrences 10–14.** Sales' "Avg sale"/"Leases" KPI accents, analytics' "Tracks with plays" engagement card, the activity-chart sparkline (stroke + gradient stops, 2 spots), the "MAQ" status chip, and the folder-rename input's focus border all used `#9d95e8`/`#7F77DD`/`#534AB7` as decorative tints with no semantic meaning (not free/rating). All moved to white/neutral, matching sibling cards on the same row that already used white.
- **Shadow-on-active-state removed.** `ProjectTagPicker`'s active tag pill had `shadow-lg shadow-white/10` stacked on top of its border — one accent signal (the border) is enough per "max one border OR one shadow."
- **Off-vocabulary radii + heavy shadow on the project hero cover.** `rounded-[24px]/[28px]` collapsed to the documented 20px hero radius; dropped the `shadow-[0_8px_32px_rgba(0,0,0,0.4)]` since the cover already has a border.

### Problems Discovered

- The purple tint was scattered as a "just pick a different color for variety" pattern across KPI/stat cards in sales and analytics — not a single reused constant, so each had to be found and fixed independently rather than via one shared token fix.

### Problems Fixed

- All five files above verified via `tsc --noEmit` (clean), `eslint` (0 errors, pre-existing warnings only), full test suite (538/538), and production build (55 pages).

### Tests Performed

- `npx tsc --noEmit`, `npx eslint` scoped to touched dirs, `npm test`, `npm run build` — all green.
- Live: `/projects` loaded via the owner's running dev server, no console errors. Local DB has 0 tracks, so sales/analytics KPI cards and the project hero couldn't be exercised with real data this pass — covered by source review + build gate instead.

### Remaining Concerns

- Playlists (`/playlists`, `/playlists/[id]`) and the rest of `/sales`, `/analytics` beyond the spots above were scanned for the specific violation classes (purple, gradients, off-radii shadows) but not given a full line-by-line "count the styles" pass per the design-direction doc's stricter definition of done — worth a dedicated pass if the owner wants surface 5 fully closed out.
- Surface 6 (PlayerBar + modals/toasts/empty states) is still open per the design-direction doc's surface order.

---

## Pass: Surface 6 — PlayerBar, toasts, overlay primitives

### Skills Used

- `.codex/skills/quiet-luxury-ui`, driven by `docs/design-direction.md` surface order item 6 ("PlayerBar + modals/toasts/empty states sweep"), principles 1 (reduction over decoration), 3 (one accent), 4 (flatter surfaces, max one border OR one shadow, 8/12/20 radii).
- `.codex/skills/antigravity-testing-release`: full gate + live browser verification with real store data.

### Area Inspected

- `src/components/player/PlayerBar.tsx` — the persistent bottom pill + Now Playing modal (highest leverage: renders on every screen in the app).
- `src/components/ui/Toaster.tsx`, `src/components/ui/Popover.tsx`, `src/components/nav/CommandPalette.tsx` — shared overlay primitives.
- `src/components/playlists/*`, `src/components/projects/*`, `src/components/tracks/TagPicker.tsx` — menus/pickers.

### Changes Made

- **PlayerBar pill — five decorative layers down to one.** Was: a 4-layer box-shadow (far cast + near cast + inset top light + inset bottom shade), a *second* full shadow stack swapped in on hover, and an absolutely-positioned gradient "sheen" overlay — all on top of the backdrop-blur and border. Now: one soft cast shadow, one hairline border, blur retained. The sheen div is deleted outright. Radius `rounded-[28px]` → `rounded-full` (it was already exactly pill-round at that height; this states the intent instead of hard-coding a number outside the radii vocabulary).
- **Play button flattened.** `bg-gradient-to-b from-white to-[#ece4d4]` + a 3-layer shadow → solid `bg-white`, no shadow. Hover scale softened 1.07 → 1.05. It's still the dominant circular anchor, now by size and contrast rather than by gloss.
- **Cover thumb.** Dropped its double shadow and hover scale-up; `rounded-[13px]` → `rounded-xl`. Placeholder gradient → flat fill.
- **Now Playing modal.** `rounded-[30px]` → `rounded-[20px]` (documented modal radius); `bg-gradient-to-b from-[#1b1712] to-[#100d09]` → flat `bg-[#14110d]`; inset-highlight dropped from the shadow.
- **Off-palette purple, occurrences 15–16.** The minor-key badge rendered purple (`#9d95e8`/`#534AB7`) in both the pill and the Now Playing modal while major keys rendered warm gold. Key is not a semantic axis that earns a second accent — both now use the warm token.
- **`shadow-2xl` → one soft cast shadow** across Toaster, Popover, CommandPalette, and 8 playlist/project/track menus and pickers. Toaster also moved off `#090907` to the card token `#14110d` and `rounded-lg` → `rounded-xl` for consistency with other floating surfaces.
- **Purple focus border** on the playlist folder-rename input (matching the projects one fixed last pass).

### Problems Discovered

- The pill was carrying **two** complete shadow stacks (base + hover swap) plus a gradient overlay, all simultaneously composited over a `backdrop-blur-3xl` — the most expensive element in the app, present on every route.
- The minor/major key badge divergence meant the app used purple as a *semantic* color for exactly one thing (minor keys) in some components while the design system reserves accents for action/active state. Fixing it removed the last structural justification for purple anywhere.

### Problems Fixed

- Verified live on `/store` with real catalogue data: pill computed `border-radius` is full-round, `box-shadow` resolves to a single visible layer, `backdrop-filter: blur(40px)` retained, **0 gradient layers** remain anywhere inside the pill, play button computes to solid `rgb(255,255,255)` with `box-shadow: none`.
- **Waveform explicitly preserved** at the owner's request mid-pass — confirmed still rendering (SVG present in the pill) after all edits; `MiniWaveform` and its container were not touched.

### Tests Performed

- `npx tsc --noEmit` — clean. `npx eslint` on all touched dirs — 0 errors, 18 pre-existing warnings.
- `npm test` — 538/538 across 100 files. `npm run build` — green, 55 pages.
- Browser: playback triggered on `/store`, Now Playing modal opened and screenshotted (flat surface, 20px radius, gold key badge), pill screenshotted, computed styles asserted programmatically as listed above.

### Remaining Concerns

- `EmptyState` (surface 6's third item) was inspected and needed no changes — it carries no shadow/gradient/off-radius decoration.
- Still-unswept `shadow-2xl`/gradient instances remain in store + share components (`CartDrawer`, `FreeDownloadModal`, `ShareModal`, share variants, `GlassPage`, `VisionLibraryView`, `ProductList`). Those belong to surfaces 1–3, which were passed earlier under a narrower definition of done; a consistency re-sweep would close them out.

### Follow-up (same surface): waveform removed from the pill player — REVERTED

Owner instruction mid-pass: no waveform on the pill player (the earlier "keep waveform"
referred to the Now Playing panel, which is untouched).

- Replaced `MiniWaveform` in the bottom pill with the same slim Spotify-style scrubber the
  Now Playing panel already uses — click-to-seek, `role="slider"`, full ARIA
  (`aria-valuenow`/`valuemin`/`valuemax`/`valuetext`), `tabIndex=0`, and the shared
  `handleSeekKeyDown` handler, so keyboard seek and screen-reader output are unchanged.
- Dropped the waveform container's inset shadow along with it, and removed the now-unused
  `MiniWaveform` import.
- Rationale consistent with principle 1: the pill is chrome; waveform detail belongs to the
  panel where there's room to actually read it.
- Verified live: 0 multi-bar SVGs remain in the pill (max 1 `<rect>` per SVG = plain icon
  glyphs), scrubber present at 210px with `aria-valuetext` "0:10 elapsed of 3:05" and the
  fill advancing during playback. tsc clean, eslint clean on the file, 538/538 tests,
  build green (55 pages).

**Reverted on owner instruction.** The owner prefers the waveform on the pill bar; it is
restored (`MiniWaveform`, 72 bars confirmed rendering live). Only the waveform swap was
reversed — every other surface-6 reduction on PlayerBar stands: pill radius, single cast
shadow, no gradient sheen, flat play button and cover, 20px flat Now Playing modal, and
the gold (not purple) key badges. Verified after revert: 0 gradient layers in the pill,
0 purple hex occurrences, tsc + eslint clean.

---

## Pass: App-wide consistency sweep — one accent, one shadow (closes surfaces 1–3 re-sweep)

### Skills Used

- `.codex/skills/quiet-luxury-ui` against `docs/design-direction.md` principles 3 ("One accent … kill decorative multi-accent usage") and 4 ("max one border OR one shadow per element"), plus principle 7 ("one anatomy per pattern") — the goal this pass was *consistency*, not another local restyle.
- `.codex/skills/antigravity-testing-release`: full gate + live computed-style assertions on three routes.

### Area Inspected

Whole `src/**/*.tsx` tree, targeting the two violation classes that earlier per-surface passes had left behind in un-swept files: the purple palette and `shadow-2xl`/`shadow-xl`.

### Changes Made

- **Purple eliminated as a decorative colour, app-wide (26 files).** The `#9d95e8`/`#7F77DD`/`#AFA9EC`/`#534AB7`/`#b39ddb` family plus its `#1a1833`/`#1a1033`/`#1a1230` backing tints were mapped onto the warm tokens majors already used (`#c8a47a` / `#1f1a10` / `#3d3020`). Covered: share variants (all four) and `ShareTrackDetailsDrawer`, `LicenseBuilder`, CRM (`BeatLog`, `contacts-shared`, `SendBeatModal`, `ContactActivityTimeline`), library + `library/[id]` MAQ status chips, `campaigns/[id]` "interested" status, `store/download` stem accents, profile's exclusive price, and 8 tracks/library/nav/player components.
- **`shadow-2xl` / `shadow-xl` eliminated app-wide (26 files).** Coloured glow shadows (`shadow-2xl shadow-white/10`) and gloss on circular buttons/avatars were deleted outright; floating panels and modals kept exactly one soft cast shadow. Also removed a `hover:shadow-xl` state on the library quick-action tiles.

### Problems Discovered

- The per-surface passes earlier in this initiative each fixed purple *locally*, which meant the same minor-key-badge and status-chip patterns kept resurfacing in files the current surface didn't cover — this is the same class of regression `CLAUDE.md` warns about for un-extracted logic. A tree-wide sweep was the only way to actually close it.
- **Two purple usages are legitimate features, not decoration**: `ACCENT_PRESETS` in `store-editor/page.tsx` and the swatch row in `profile/page.tsx` are the producer's storefront accent-colour picker. These were explicitly protected during the sweep (stashed behind placeholders before the colour mapping ran, restored after) and verified still functional afterwards.

### Problems Fixed

- Verified live via computed styles, not source diff:
  - `/store` — 921 elements scanned, **0** purple-family computed colours.
  - `/library` — 870 elements scanned, **0** purple; the MAQ chip now computes to neutral white/60.
  - `/profile` — the accent picker still renders **all 6** swatches including `rgb(127,119,221)`, confirming the protected feature survived.
- `grep` confirms purple hex now appears in exactly two places tree-wide: the two picker arrays.

### Tests Performed

- `npx tsc --noEmit` — clean. `npx eslint .` — 0 errors (96 pre-existing warnings).
- `npm test` — 538/538 across 100 files. `npm run build` — green, 55 pages.
- Live computed-style assertions on `/store`, `/library`, `/profile` as listed above.

### Remaining Concerns

- Colour and shadow are now consistent tree-wide, but the doc's stricter per-surface definition of done ("count the text styles; ≤ 4 visible at once") has only been applied to `library/page.tsx`. `store-editor/page.tsx` (3200+ lines) remains the largest un-collapsed type scale.
- `docs/design-direction.md` surfaces 1–6 are now all passed at least once; what's left is depth, not coverage.

---

## Pass: Type scale + radii collapse — store-editor and global chrome

### Skills Used

- `.codex/skills/quiet-luxury-ui` against `docs/design-direction.md` principle 2 ("Fewer sizes per screen, target ≤ 4 text styles visible at once") and principle 4's radii vocabulary (8px controls / 12px cards / 20px modals — "nothing else").
- `.codex/skills/antigravity-testing-release`: full gate, plus computed-style measurement of the *rendered* page rather than the source file.

### Area Inspected

- `src/app/(dashboard)/store-editor/page.tsx` (3219 lines) — the last un-collapsed type scale, flagged as remaining in two prior passes.
- `src/components/player/PlayerBar.tsx`, `src/components/nav/TopBar.tsx`, `src/components/nav/Sidebar.tsx` — global chrome, pulled in once measurement showed they were contributing off-vocabulary sizes to *every* page.

### Changes Made

- **store-editor type scale: 9 sizes → 7**, collapsed onto the vocabulary `library/page.tsx` already established rather than a new one: `8px→9px` (both were doing the micro-label job), `12px→11px` (near-duplicate; library has no 12px), `15px→16px` (library's stat-value size). Display sizes 28/36px untouched.
- **store-editor radii: 5 → 3.** `rounded-md` (6px) → `rounded-lg` (8px, the documented control radius, 23 occurrences); `rounded-2xl` (16px) → `rounded-xl` (12px) since all three usages were cards, not modals; dropped a `sm:rounded-2xl` responsive radius step (a size change that communicated nothing).
- **Global chrome aligned.** PlayerBar 5 sizes → 3 (`7px`/`8px`→`9px`, `12px`→`11px`); TopBar 6 → 4; Sidebar 5 → 3. All now inside the 9/10/11/13 body vocabulary.

### Problems Discovered

- **Collapsing a page file is not sufficient on its own.** After store-editor's own scale was clean, the *rendered* page still measured 9 distinct sizes — the extras were leaking in from persistent chrome (PlayerBar's 8px key badge and 12px marquee title, the nav's 8px/12px tabs). Source-level greps would have reported success here; only measuring computed styles on the live page exposed it. This is why the chrome components were pulled into the pass.
- Because that chrome renders on every route, the three-file fix improves the type discipline of the whole app, not just this surface.

### Problems Fixed

- Verified live on `/store-editor`: rendered distinct text sizes **9 → 7**, with the body scale now 9/10/11/13 plus a 16px stat value and one 36px display heading.
- Radii in the source file are now exactly three values: 8px controls, 12px cards, full pills.

### Tests Performed

- `npx tsc --noEmit` — clean. `npx eslint .` — 0 errors, 96 pre-existing warnings.
- `npm test` — 538/538 across 100 files. `npm run build` — green, 55 pages.
- Computed-style measurement of the rendered `/store-editor` before and after, on visible elements only.

### Remaining Concerns

- One stray 14px remains on the rendered page, from a shared track-title component (`TrackCard`/`StoreListView` use `text-[14px]` for titles). It's a deliberate title size used consistently across list surfaces, so it was left alone rather than folded into 13px — changing it would touch every list in the app and deserves its own decision.
- With this, every surface in `docs/design-direction.md` has been passed and the two tree-wide violation classes (multi-accent colour, stacked shadows) plus the type/radii vocabulary are consistent. The initiative's original checklist is complete.

---

## Pass: Accent rule amended + generic greys folded into the warm palette

### Skills Used

- `.codex/skills/quiet-luxury-ui`, principle 3 (one accent) and the hard constraint
  "existing tokens only — no new colors".
- `.codex/skills/antigravity-testing-release`: full gate + live computed-colour measurement.

### Area Inspected

Whole tree. This pass began as an audit of my own prior claim that the initiative was
complete — it was not.

### Problems Discovered

- **The master prompt's central colour rule was not implemented anywhere.**
  `design-direction.md` principle 3 specified a warm `#D4BFA0` accent "reserved for the
  primary action and the active/playing state". That hex appeared in **zero files**: the
  beige-to-white/alpha migration (commit `3fe5698`, which predates this agent's involvement)
  had replaced it app-wide with `#FFFFFF`. Every prior pass in this initiative was enforcing
  principles 1/2/4/7 against a codebase that had silently dropped principle 3. Reporting the
  initiative "complete" last turn was wrong, and this was the gap.
- **233 distinct hex values** against a documented ~12-token palette. `globals.css` already
  defines a full token system (`--bg-page`, `--accent`, `--text-*`, a `--dr-*` scale) but
  **175 files hardcode hex while only 15 use `var(--accent)`** — so there is no single place
  to change a colour, which is why colour keeps drifting back.
- **216 uses of pure neutral greys** (`#0E0E0E` ×135, `#CCCCCC`, `#111111`, `#777777`,
  `#222222`, `#AAAAAA`, `#333333`, `#555555`) inside a palette explicitly specified as warm
  ("ink-on-bone inverted to warm near-black").

### Owner Decisions

Surfaced both as an explicit choice rather than guessed:
1. **Accent** → *white is correct; update the doc.* The migration's direction stands.
2. **Colour system** → *fold the greys only*; the broader hex-to-token migration is deferred.

### Changes Made

- **`docs/design-direction.md` principle 3 rewritten** to specify `#FFFFFF` + alpha steps as
  the accent, with an explicit "Amended" note recording that it originally said `#D4BFA0`,
  why it changed, and that the warm palette still governs *surfaces and text* — it is the
  accent specifically that is white. Also notes the producer's storefront accent picker is a
  user-controlled setting deliberately out of scope.
- **Generic greys folded into the warm palette, 79 files.** Eight mappings, every target a
  value already present in the codebase (or documented in CLAUDE.md), so the distinct-hex
  count went *down* rather than up: `#0E0E0E`/`#111111`→`#0D0D0A`, `#222222`→`#1f1a10`,
  `#333333`→`#3d3020`, `#555555`→`#5a5142`, `#777777`→`#706B61`, `#AAAAAA`→`#AAA294`,
  `#CCCCCC`→`#C7B89D`. Luminance-preserving, so this is a temperature shift, not a contrast
  change.

### Problems Fixed

- Zero pure neutral greys remain in source. Distinct hex 233 → 226.
- Verified live on `/library` (786 visible elements): the only pure-neutral computed colours
  remaining are `rgb(255,255,255)` and `rgba(255,255,255,0.094)` — i.e. the accent itself —
  against 322 warm colour usages. That is precisely the amended principle 3.

### Tests Performed

- `npx tsc --noEmit` clean · `npx eslint .` 0 errors (96 pre-existing warnings) ·
  `npm test` 538/538 · `npm run build` green.
- Live computed-colour scan + screenshot of `/library`.

### Remaining Concerns

- **Deferred by owner decision:** the hex-to-token migration (175 files hardcoding hex vs 15
  using `var(--*)`). Until that lands, colour has no single source of truth and future drift
  is likely — this is the root cause behind the repeated purple regressions, not a cosmetic
  issue.
- The stray 14px shared track title (`TrackCard`/`StoreListView`) remains, as it is applied
  consistently across every list surface and changing it is a product decision.

---

## Chapter: Beat preview player — spectral waveform revamp

### Skills Used

- Research first (owner asked for it): DAW/Rekordbox/Audition spectral-colouring conventions,
  plus GitHub prior art (wavesurfer.js spectrogram, waveform-playlist, waveform-visualizer).
- `.codex/skills/quiet-luxury-ui` for the control restyle; CLAUDE.md rule 4 (pure-logic
  extract + Vitest) for the colour mapping.

### Area Inspected

`src/components/player/PlayerBar.tsx` (Now Playing card), `CoverWaveform.tsx`,
`src/lib/audio/visual-peaks.ts`, the peaks pipeline, `src/lib/audio/cdn.ts`, `/api/audio`.

### Problems Discovered

- **The existing "DAW waveform" was not spectral at all.** `buildDawWaveformBars` assigned a
  frequency band per bar via `index % 5` — a positional cycle with zero relationship to the
  audio. It *looked* like frequency information while carrying none.
- **The peaks pipeline stores amplitude only** (`{version, peaks[], duration, length}`), so
  there was no frequency data anywhere to colour from. Real spectral colour required new
  analysis, not a new renderer.
- **Analysis initially fell back to amplitude on the live store.** Root cause was not a bug:
  `canFetchReadableAudio` deliberately returns false for `.r2.dev` because the public bucket
  sends no CORS headers — `<audio>` can *play* those bytes but `fetch()` cannot *read* them.

### Changes Made

- **`src/lib/audio/spectral-peaks.ts` (new, pure).** `buildSpectralBars` turns per-slice
  low/mid/high energy into coloured bars; `buildAmplitudeBars` is the honest fallback;
  `resampleSeries` fits any peaks resolution to the lane's bar count. Design decisions worth
  keeping: bands are normalised *independently* (highs carry far less energy, so a global
  normalise renders hats black and everything reads red), height uses *raw* loudness (so a
  quiet intro stays short), and weights run through a `CONTRAST_EXPONENT` power curve.
- **`src/hooks/useSpectralPeaks.ts` (new).** Fetches once, decodes mono at 22.05 kHz, renders
  three parallel `OfflineAudioContext` passes through lowpass 250 Hz / bandpass 1.4 kHz /
  highpass 4 kHz, reduces each to per-slice RMS. Session-cached per track at 512 slices;
  failures recorded so a doomed decode is never retried; stale results discarded if the user
  skips tracks mid-analysis.
- **`resolveAnalysisUrl`** routes analysis through the same-origin `/api/audio` proxy when the
  direct URL isn't fetch-readable — exactly what CLAUDE.md reserves that proxy for
  ("surfaces that still decode audio"). Playback is untouched and still streams direct from
  R2/CDN; this is one cached fetch per track, only while the preview is open.
- **`src/components/player/SpectralWaveform.tsx` (new).** The waveform is now its own lane,
  no longer painted over the cover. Doubles as the scrubber: click, pointer-drag (listeners
  on `window` so the gesture survives leaving the lane), and keyboard via the shared, already-
  tested `keyboardSeekFraction` helper rather than a second local implementation. Spotify-style
  dot rides the playhead and grows while dragging. Played audio is dimmed rather than
  recoloured so spectral information stays readable across the whole lane.
- **Now Playing card rebuilt.** Cover art is clean and unobstructed; transport controls are one
  step smaller with translucent glass fills (play button stays the only solid element, so it
  remains the single obvious action); top-bar buttons matched.

### Problems Fixed

- Verified live on `/store` with a real preview: **96 bars, 79 distinct colours** (was 1 flat
  fallback colour), legend in the `ready` state, and a musically sensible distribution for a
  trap beat — 54 bass-dominant warm bars vs 38 mid-dominant green.
- **Caught and fixed a real quality flaw mid-pass:** the first working version rendered muddy
  grey-green because per-band normalisation leaves most slices with similar relative levels,
  so a plain weighted average lands on the midpoint of the three colours. Added the
  `CONTRAST_EXPONENT` power curve (2.6) — colour spread went from visually flat to 111 channel
  distance. Pinned with a regression test.

### Tests Performed

- 22 new unit tests on the pure mapping (dominance, per-band normalisation, raw-loudness
  height, NaN/Infinity, negative magnitudes, all-silent, colour separation, resampling).
- `npx tsc --noEmit` clean · `npx eslint .` 0 errors · `npm test` **560/560** (was 538) ·
  `npm run build` green.
- Live: playback + preview opened on `/store`; bar count, distinct colours, colour spread,
  band distribution, legend state and slider ARIA all asserted from computed styles.

### Remaining Concerns

- **`CoverWaveform.tsx` is now unused** by the card but still in the tree; it was left in place
  rather than deleted in the same pass as the revamp. Worth removing once the new lane has
  been used in anger.
- Spectral analysis needs *readable* bytes. Where it can't get them it degrades honestly to
  "Amplitude only" rather than faking bands. Setting `NEXT_PUBLIC_R2_CDN_URL` to a
  CORS-enabled custom domain would let analysis skip the proxy entirely.
- Analysis is client-side and per-session. If this becomes central to the buying flow, the
  three band series belong in the peaks sidecar generated at upload time.

### Follow-up: fake spectral concept removed from the codebase

Cleanup after the revamp, so the misleading abstraction can't be resurrected:

- **Deleted `src/components/player/CoverWaveform.tsx`.** Orphaned once the preview card stopped
  painting the waveform over the artwork. Confirmed no remaining importers first (the only
  `CoverWaveform` string hits left were the unrelated `analyzeCoverWaveform` upload helper and
  a comment in the new component).
- **Removed the `band` field from `buildDawWaveformBars` / `DawWaveformBar`.** Traced its
  readers: exactly one, the component above. With that gone it was dead data whose only purpose
  was to *look* like frequency information. Two tests asserted on it (`band: 'low'` at index 0,
  `band: 'high'` at index 4) — those were pinning the `index % 5` behaviour itself, so they were
  updated rather than kept.
- **Documented what the function actually does.** `isBeat`/`isDownbeat` stay positional and that
  is correct — a 1/4 and 1/16 ruler is how a DAW draws its grid — and `isTransient` is genuinely
  derived from neighbouring peak heights. The docblock now says so explicitly and points at
  `spectral-peaks.ts` for real frequency colour, so the next reader doesn't re-add a fake band.

Verified live that the pill waveform (which the owner explicitly asked to keep) is unaffected:
72 bars, 18 beat-grid lines, transient glow intact. tsc clean, eslint 0 errors, 560/560 tests,
build green.

Spawned a separate task for the newly-orphaned `--wave-*` design tokens and
`src/lib/audio/artwork-safety.ts` — those are design-system decisions rather than cleanup, and
the 5-band `--wave-*` scale contains a purple (`#695FAD`) that shouldn't be re-adopted after the
accent work.

### Follow-up: spectral lane extended to both preview drawers

The revamp initially landed only on the Now Playing card, which is the *producer's* surface.
The owner asked for the preview drawers too — correctly, since those are where auditioning
actually happens.

- **`src/components/store/BeatPreviewDrawer.tsx`** — the buyer's audition surface on `/store`.
  Replaced the flat `ProgressBar` line with `SpectralWaveform`. Interaction semantics preserved
  exactly: seeking when the drawer's track is the current one, starting playback when it isn't
  (`canSeek` stays true whenever a duration exists so the lane is always interactive, and the
  `onSeek` callback routes play-vs-seek as before).
- **`src/components/share/ShareTrackDetailsDrawer.tsx`** — what a recipient sees from a DM'd
  link. Same swap. This drawer's `onSeek` contract is in *seconds*, not a fraction, so the lane's
  fraction is converted at the call site. Added `peaks_url` to the file's local `Track` interface
  and introduced `effectiveDuration` (live engine duration, falling back to stored metadata) so
  the lane is seekable immediately rather than only after playback begins. Removed the
  now-superseded `handleSeek`.
- Fixed another instance of the broken `bg-white/` class (opacity modifier missing) that the old
  progress line carried.

All three preview surfaces — Now Playing card, store drawer, share drawer — now render the same
component, so a buyer, a recipient and the producer all read the same waveform.

Verified live on `/store` by opening a beat card: 96 bars, **87 distinct colours**, colour spread
111, 54 bass-dominant vs 38 mid-dominant, legend in the `ready` state, `aria-valuetext`
"0:00 elapsed of 3:05". tsc clean, eslint clean on both files, 560/560 tests, build green.

The share drawer could not be exercised live (needs a valid share token), so it is covered by
types + build + the fact that it renders the identical component with a converted callback.

### Follow-up: share drawer verified live (gap from the previous entry closed)

The previous entry admitted the share drawer had only been covered by types + build, never
clicked. Closed that properly rather than leaving it asserted:

- Pulled a real, non-expiring track share token from `/api/links` (`/share/rYcAO6JqqgNI`),
  loaded the public share page, and opened the track details drawer.
- **Lane confirmed on the share surface:** 96 bars, 87 distinct colours, colour spread **222**
  (notably higher than the store track measured earlier — a different beat with more spectral
  variety, which is itself evidence the colour tracks real audio rather than a constant),
  legend in the `ready` state, `aria-label` "Seek COULD IT BE 130 BPM",
  `aria-valuetext` "0:00 elapsed of 1:15".
- **`effectiveDuration` fallback proven:** the lane reported 1:15, the share *preview* length,
  before playback had begun — which is exactly what that fallback was added for.
- **Play/seek routing proven:** with the drawer's track active the lane's click routed to seek
  (not play), and the drawer's own transport flipped the header from "Paused" to "Now playing".
- **Dot behaviour proven:** the Spotify-style thumb appears on the lane once `isPlaying` is
  true, per `showThumb = isPlaying || hovering || dragging`.

Method note: an initial attempt used a synthetic `PointerEvent`, which cannot start playback —
browser autoplay policy requires a real user gesture — so the check was redone with genuine
clicks through the browser tool. Worth remembering for future audio verification.

Not proven, and stated rather than glossed: the share page's own `<audio>` element carries an
empty `src` in this local environment, so the playhead was never observed physically advancing.
That is share-page playback plumbing untouched by this work, not a regression in the lane.

---

## Phase 1 — Repair the scripted-migration damage (accessibility)

### Skills Used

`.codex/skills/quiet-luxury-ui` (hard constraint: "keep all aria attributes, keyboard handling,
focus states"), `.codex/skills/antigravity-testing-release`.

### Problems Discovered

- **167 dead Tailwind classes across 67 files**, all collateral from the scripted beige→white
  migration (`3fe5698`) — the same commit that had already broken `LiquidGlassButton`.
  Two defect shapes: an empty opacity modifier (`border-white/` with no value, 142×) and a
  doubled one (`ring-white/30/40`, 25×). **Both compile to no CSS at all.**
- **~10 of them were `focus-visible:` rings** on elements that also set `focus:outline-none` —
  so those elements had *no visible keyboard focus indicator whatsoever*. Confirmed live before
  the fix: a focused store list row computed `boxShadow: none` **and** `outline: none`.
  Affected the shared `ui/Dropdown` and `ui/ProductList` primitives (propagating to every
  consumer), plus `store/BeatCard`, `StoreListView`, both checkout inputs, `store/[id]`,
  `TrackGridCard`, `StemUploader`, `MiniWaveform`.
- `ui/MediaCard.tsx:67` — the *selected* state rendered no border at all.
- These are invisible to `tsc`, ESLint and a passing build, which is why they survived several
  review passes including my own.

### Changes Made

- **Focus rings → `ring-white/60`.** Deliberately *not* a verbatim restore of the pre-migration
  alphas: those included `ring-white/10` on checkout, which is invisible on a near-black
  surface. A focus indicator that fails contrast defeats the purpose of the fix, so one
  clearly-visible value is used across all of them (principle 7, one anatomy per pattern).
  `TrackGridCard`'s ring is *selection*, not focus, so it keeps its original `/60`.
- **`border-white/` → `border-white/20`** (142 sites). Context sampled across 40+ sites was
  consistently the active/selected branch of a ternary, or a panel paired with a `bg-white/10`
  fill — i.e. the beige accent border the migration stripped. `/20` is the emphasis step above
  the `/10` default.
- **`bg-white/` → `bg-white/10`** (6 sites) — fills stay subtler than borders.
- **`hover:bg-white/90/10` → `hover:bg-white/90`** (25 sites) — the migration wrote `/90` and
  left the pre-migration alpha stranded; the first value is the intended one.

### Guardrail

`src/lib/ui/tailwind-classes.test.ts` — scans every tracked source file for both defect shapes
and fails with exact `file:line` plus the offending class string. **Verified it actually
catches a regression** rather than passing vacuously: re-injected the `MediaCard` defect, watched
the suite fail naming that exact line, then restored and watched it pass.

### Problems Fixed

Verified live in the browser with a side-by-side probe of the generated CSS:
- `ring-white/60` → `--tw-ring-color: color-mix(in oklab, #fff 60%, transparent)`
- `ring-white/30/40` → `--tw-ring-color: (none)` — confirming the broken form produced nothing
- `border-white/20` → a real colour at 0.2 alpha

Also confirmed real keyboard focus (Tab, not programmatic `.focus()`, which does not reliably
trigger `:focus-visible`) paints a visible indicator.

### Also fixed this pass — a fourth font

The owner asked why the font had changed. It was **not** this initiative: `Inter` was a fourth
face bound to `--font-store` and scoped via `.store-ui` to override `.font-mono` / `.text-eyebrow`
/ `.text-micro` on `/store` and `/store/producer` only — so storefront labels rendered in a
different typeface to the rest of the app, contradicting the "three faces" rule in AGENTS.md.
My type-scale work had consolidated more labels onto the mono scale, which is exactly the set
Inter overrode, making the split newly obvious. On the owner's decision, removed: the
`@font-face`, the `--font-store` token, the `.store-ui` override, `InterVariable.woff2`, and the
stale Inter entries in `design-system/foundations/typography.ts`. The Inter reference in the
contact **email template** stays — different rendering context entirely.

Verified live: Inter no longer loaded; `/store` now computes to Akira Expanded (603 elements) and
Panchang (166) only.

### Tests Performed

`npx tsc --noEmit` clean · `npx eslint .` 0 errors (96 pre-existing warnings) ·
`npm test` **562/562** across 102 files (up from 560; +2 guardrail) · `npm run build` green.

### Remaining Concerns

- The `text-black bg-white font-semibold shadow-md` pill style recurs across ~25 of the repaired
  sites. Those are exactly the solid-white buttons Phase 2/5 replace with translucent controls —
  left alone here deliberately, since Phase 1's job was only to make the classes *valid*.

---

## Phase 2 — Rewrite the design direction: control language

### Area Inspected

`docs/design-direction.md` — the master spec every UI pass traces back to.

### Problems Discovered

- **The spec sanctioned the thing the owner disliked.** Principle 3 said white "is reserved for
  the primary action and the active/playing state" — which reads as *use white for buttons*.
  Combined with the beige→white migration mechanically rewriting every accent-coloured button
  as `text-black bg-white font-semibold shadow-md`, the result was a wall of solid-white
  buttons across the app. The spec was documenting a migration side effect as if it were a
  design decision.
- Measured baseline: **288 solid `bg-white` usages across 100 files**, of which **31 across 24
  files** carry that exact migration signature.
- The spec still claimed three fonts while a fourth (Inter) shipped — now true again after
  Phase 1 removed it, so the constraint was tightened to say so explicitly.
- The surface-order list still read as a to-do although all six surfaces had been passed, which
  made it useless for deciding what to do next.

### Changes Made

- **Principle 3 rewritten**: the accent marks **state** (active/playing/selected/focused), it is
  **not a button surface**. Kept the amendment history visible rather than silently rewriting,
  so the next reader understands why it changed twice.
- **New "Control language" section** — the substantive addition. A four-state translucent scale
  (rest `bg-white/[0.06]` → hover `/[0.10]` → active `/[0.14]` → disabled `opacity-40`), with
  solid white reserved for **exactly one primary action per view**. Explicit rules for chips,
  icon-only controls (no fill at rest — prominence from size and spacing), and status badges
  (text + hairline, never solid). Includes the *why*: any remaining
  `text-black bg-white font-semibold shadow-md` cluster is migration residue, not intent.
- **New "The beat preview player" section** — captures the owner's supplied reference so Phase 4
  has a written spec rather than living only in screenshots: continuous mirrored waveform (not
  bars), frequency colouring, the `dB · Hz · note ± cents` readout, thin playhead, metadata line,
  remaining-time progress, plain-icon transport, cover art as anchor with the waveform *below*
  it. Notes that waveform colour is deliberately exempt from the one-accent rule, because there
  colour is information rather than decoration.
- **Surface order replaced with an ordered open-work list** carrying the audit numbers, so the
  next session can pick up without re-deriving them.
- **Three-faces constraint tightened** to name the faces and record that Inter was removed.

### Tests Performed

Docs-only change; `npm test` re-run to confirm nothing depends on the file — 562/562 green.

### Remaining Concerns

- The doc now *describes* the translucent language but nothing enforces it. The Phase 1 guardrail
  pattern (a Vitest scan) could be extended to flag new `text-black bg-white font-semibold`
  clusters once Phase 5 has cleared the existing ones — pointless to add before then, since it
  would fail on 31 known sites.

### Correction — the Phase 1 guardrail flagged itself

Immediately after the Phase 2 commit, `npm test` went red: 2 failures, both in the new
`src/lib/ui/tailwind-classes.test.ts`, reporting three violations **inside the guardrail file
itself** — its own doc comments and test names spell the defect patterns out verbatim.

Why it was not caught in Phase 1: `sourceFiles()` uses `git ls-files`, which lists only
**tracked** files. When the test was first run it was still untracked, so it never scanned
itself and passed. Committing it is what made it visible to itself and turned it red. The
Phase 1 run was genuinely green at the moment it was measured, and became false the instant it
landed — a nasty shape of bug, since the verification and the regression cannot both be
observed in the same state.

Fixed by excluding the file from its own scan, with the reasoning recorded in the code so the
filter is not later "cleaned up" as redundant. Re-verified the exclusion is narrow enough to
still work: injected a doubled modifier into `ui/Dropdown.tsx`, watched the suite fail naming
that exact line, restored, watched it pass.

Process note: the Phase 2 push was chained after the test command without gating on its exit
status, so a red suite was pushed. `main` was red for one commit. Gate and push must be
separate steps.

---

## Phase 4 (first pass) — Continuous canvas waveform + readout

### Problems Discovered

- The lane was **96 discrete flex `<span>` bars**, which was the owner's core
  objection: *"mine is just bars… I want the waveform to really correspond to the audio."*
- **The colour was being hidden by the renderer, not missing.** Reading pixels back off the
  canvas showed 42 distinct colours at 0.395 mean saturation — the palette *was* applying. The
  problem was `globalAlpha = 0.28` on unplayed audio: since most of a track is unplayed most of
  the time, the spectral colour (the entire point of the waveform) was invisible across most of
  the lane. Raised to 0.55.
- **The palette itself was too desaturated.** An earlier revision pulled the band colours toward
  the warm UI palette (lows to amber, highs to near-white), which read as flat grey-green. This
  is the one place in the app where colour is *data*, so it needs to be legible as colour to
  justify its exemption from the one-accent rule.
- **Linear amplitude scaling made a mastered beat look like a thread.** Most columns sit far
  below the peak, so the waveform had almost no body. A 0.62 gamma curve lifts the low end the
  way DAW displays do.

### Changes Made

- **`SpectralWaveform` rewritten as a canvas renderer.** One filled column per CSS pixel, drawn
  mirrored about a centre axis. Canvas rather than DOM because a continuous waveform is hundreds
  of columns — as elements that is hundreds of nodes restyled on every progress tick, the same
  scrolling-jank class of problem removed elsewhere in this codebase.
- **Readout overlay** — `−23 dB · 52.0 Hz · G#1 3¢`, read from the analysis at the playhead
  slice, monospace + `tabular-nums` so it doesn't jitter, `whitespace-nowrap` after the first
  attempt wrapped mid-value onto two lines.
- **Thin full-height playhead**, no glow. Legend chips removed — the readout carries the
  information now.
- **Elapsed / remaining** (`−2:35`) rather than elapsed / total, per the reference.
- **`prefers-reduced-motion` honoured** (a hard-constraint gap flagged in the audit) and column
  count now follows a `ResizeObserver`, replacing the hard-coded 96 bars that became ~1.3px per
  bar on a 320px phone.
- **`useSpectralPeaks` extended** to return per-slice `db` and `hz`, computed from the buffer it
  already decodes — so the readout works today without waiting on the sidecar. `pitch.ts` is pure
  and client-safe, so the same code will serve both sides once analysis moves server-side.

### A test that was passing for the wrong reason

Changing the palette failed `separates colour rather than averaging to mud`. Investigating rather
than adjusting the expectation: the test fed three **constant** bands, and because each band is
normalised against its own peak, a constant band always normalises to 1 — so all three came out
equal and the colour was grey *by construction*. The assertion had been passing only by accident
of the old palette's channel ordering. Rewrote it with varying series so a slice genuinely sits
at the low band's peak while mid and high sit below theirs, and added the mirror case so the
mapping is pinned at both ends.

### Tests Performed

`npx tsc --noEmit` clean · `npx eslint .` 0 errors · `npm test` **610/610** · build green.
Verified live on `/store` by reading pixel data back off the canvas — colour count, saturation
and per-column values — rather than trusting the screenshot.

### Remaining Concerns

- Sampling `document.querySelector('canvas')` initially returned the *store hero* canvas, not the
  waveform; there are two on the page. Any future canvas assertion needs to select by parent.
- Cover-art animation still pending from the owner.
- The sidecar plumbing (Phase 3 remainder: `uploadBandsSidecar`, `tracks.bands_url` migration,
  8 write paths, backfill) is still open. The renderer works without it; the sidecar removes the
  per-visitor decode and the `/api/audio` round-trip.

---

## Phase 4 (second pass) — Audio-reactive animation

### Owner request

"Make it more like [a YouTube Short] and it should be audio reactive and follow the slider and
time of the song." **The video could not be viewed** — YouTube gates fetching behind a consent
redirect, and video frames aren't extractable regardless. Built from the written brief only;
the visual reference remains unconfirmed.

### Changes Made

- **requestAnimationFrame render loop** replaces repaint-on-prop-change. The player reports
  progress only a few times a second, so painting on that alone makes the waveform *step*. The
  loop eases toward the reported position, so it moves continuously while staying locked to the
  slider and clock. Large deltas (>2%) snap instead of easing — those are seeks, and gliding
  after a drag would feel broken.
- **Reactive bloom**: columns within ~6% of the playhead swell with the current loudness, with a
  squared falloff, so the waveform visibly pumps in time with the track.
- **Playhead glow** tinted by the currently dominant band and scaled by level — the clearest
  signal that the visual is tracking *audio* rather than just the clock.
- Both level and position are smoothed (0.2 / 0.25 lerp) so the motion breathes instead of
  flickering at slice boundaries. All reactive motion is disabled under `prefers-reduced-motion`
  — the level term is forced to 0, leaving the waveform static but fully legible.

"Reactive" is driven by the **precomputed per-slice level and band mix**, not a live
`AnalyserNode`. An analyser needs `createMediaElementSource`, which requires CORS on the audio
(the wall that already forces the analysis proxy) *and* would route playback through Web Audio,
endangering the synchronous tap-to-play path. Precomputed data carries the same information at
no risk.

### Problems Discovered

- **`Cannot update ref during render`** (eslint `react-hooks/refs`): `posRef.current = pos` at
  render time is unsafe under concurrent rendering, where a render may be discarded. Moved into
  an effect.
- **A hook-order crash that blanked the page.** React reported the previous render's hook list as
  `useRef, useState x4, useRef` — which is exactly the *pre-rewrite* component's shape, against a
  new list starting `useState` at position 6 (the `db` state added to `useSpectralPeaks`). The
  new code was compiled but a stale module instance was still mounted; a plain reload did not
  clear it. Fixed by stopping the dev server, clearing `.next/cache`, and restarting — after
  which the page rendered and the drawer opened normally.
- Method note: an initial grep for hook order used `use(Ref|State)\(` and **silently missed every
  generic call** (`useState<Foo>(...)`), producing a wrong picture of the component. The corrected
  pattern `use(Ref|State|...)[<(]` is what made the real order visible.

### Tests Performed

`npx tsc --noEmit` clean · `npx eslint .` 0 errors · `npm test` 610/610 · `npm run build` green.

### NOT verified — stated rather than glossed

The animation itself was **not** confirmed running. After the cache clear the store page rendered
and the drawer opened once, but the preview browser then became unreliable — it spontaneously
navigated to `/library`, and subsequently `/store` rendered only the player pill (body text 67
chars) despite `/api/store` returning 5 tracks with HTTP 200 and no console or server errors. The
frame-sampling check that would prove the canvas is animating could not be completed. The
hook-order crash *is* confirmed fixed (console is clean where it previously errored on every
render), but "the waveform visibly pulses with the music" rests on code inspection, not
observation.

### Remaining Concerns

- Re-run the frame-sampling verification in a fresh browser session before trusting the reactive
  behaviour.
- Sidecar plumbing (Phase 3 remainder) still open.
- Cover-art animation still pending from the owner.

---

## Phase 4 (third pass) — Serato colour model, researched

### Research

Owner asked for Serato/Rekordbox-style colouring where hue corresponds to content
(bass/voice/highs). Serato's published model:

| Colour | Band | Content |
|---|---|---|
| Red | below ~200 Hz | kick, 808, sub |
| Green | ~200 Hz – 1.5 kHz | **vocals**, snare, melody |
| Blue | above ~1.5 kHz | hats, cymbals, air |

### The architectural finding

Serato uses **additive RGB — each channel's intensity IS that band's amplitude**. Mine blended
three fixed palette hues by *relative share*. That distinction explains every colour complaint
so far: a share-blend can only ever express "which band dominates", and since each band is
normalised against its own peak, most slices have all three at a similar relative level, so
nearly every column landed on the midpoint of the palette — a flat grey-green. **Blending fixed
hues was the wrong primitive; the amplitudes are the colour.** Full-spectrum content is
unrepresentable in a share-blend, but in an additive model it simply reads bright.

### Changes Made

- **Rewrote the colour model to additive.** A perceptual gamma (0.55) lifts quiet band content,
  and a floor stops any visible column crushing to black.
- **Crossovers moved to Serato's** 200 Hz / 1.5 kHz (from 250 Hz / 4 kHz), in both the client hook
  and the server module — they must stay in lockstep or the two produce different colours. The mid
  band was also **widened** (bandpass Q 0.7 → 0.5, centred 550 Hz): a narrow peak at 1.4 kHz
  sampled one frequency and missed most of the voice, which is precisely the band the owner wanted
  represented.
- **Tinted the primaries** on the owner's follow-up ("more coherent with the rest"): ember red,
  warm sage, cool pale blue, scaled so a full-spectrum sum lands on the app's warm bone
  (~252,222,199) rather than clinical white. Each primary is still unambiguously R/G/B in
  isolation, so the Serato reading survives while the waveform belongs to the same product as
  everything around it.

### Tests

Two tests failed on the model change and were **rewritten to assert the new meaning rather than
loosened**: full-spectrum is now "brightest and warm, brighter than bass-only" (not "near-white",
which the tinted model deliberately isn't), and the quiet-highs case asserts blue-leading and
visible rather than a hardcoded channel value.

`tsc` clean · `eslint` 0 errors · **612 tests** · build green.

### Verified live

Pixel-sampled 350 columns of a trap instrumental: **238 red-leading** (kick/808), **50 blue**
(hats), **37 white** (full-spectrum transients), **25 green** (mids). Musically correct for a
bass-driven beat — and full-spectrum hits rendering white is only possible in the additive model,
so that distribution is itself the evidence the rewrite worked.

Sources: Serato Support "Track Overview Display"; Serato forum thread on crossover frequencies.

### Correction — the warm tint was wrong

The previous pass tinted the band primaries toward the app's warm palette so a full-spectrum sum
landed on bone. **The owner rejected it**: it made bass-heavy material read amber, which is not
what Serato or the reference screenshots look like (those are vivid blue and magenta).

Reverted to near-pure RGB (`255,42,58` / `46,230,104` / `58,138,255`), desaturated only slightly
so the bands mix into clean secondaries rather than clipping. The reasoning is recorded in-code so
it isn't "harmonised" again: the waveform is an instrument readout, not decoration, and
`design-direction.md` already exempts it from the one-accent rule for that reason.

**A test lesson.** The full-spectrum colour test had now been rewritten three times — once per
palette retune — because it pinned an exact hue. It has been rewritten to assert the *invariant*
instead: a full-spectrum slice is the brightest and least saturated column, which holds for any
palette. It was tracking the implementation rather than the behaviour.

### Precision

`turbo/libdjwaveform` (a Serato-style renderer) notes its own limitation: *"we only draw a
mirrored column-graph, not an anti-aliased interpolated (smooth) waveform like Serato."* Ours was
the same column graph. Two changes toward the reference:

- **Two-tone columns** — a lightened core inside the saturated envelope. Both reference
  screenshots show this: a bright band through the middle with deeper colour at the extremes. It
  separates sustained energy from transient peaks and is most of what makes Serato's waveform look
  detailed rather than flat.
- **0.15px column overlap** — sub-pixel positioning was leaving hairline gaps that read as
  vertical banding across the lane.

`tsc` clean · `eslint` 0 errors · 612 tests · build green. Verified at 0:00 the lane correctly
draws only the right half, since nothing exists before t=0.

### Still open

- Sidecar plumbing (Phase 3 remainder): `uploadBandsSidecar`, `tracks.bands_url` migration, the 8
  write paths, backfill. Analysis still runs per-visitor in the browser.
- A true frequency→RGB *gradient* (libdjwaveform interpolates between control points over a
  continuous spectral centroid) rather than three discrete bands — likely the remaining gap
  between this and Serato's exact look.
- Cover-art animation, pending from the owner.

---

## Phase 4 (fourth pass) — Serato's real algorithm, from source

### Research

Cloned `turbo/libdjwaveform` (a Serato/NeuralMix-style renderer) and read `djwaveform.c`
directly rather than relying on documentation, which omitted every number that mattered. The
per-column algorithm:

```c
for each FFT bin k:
    pwr    = re*re + im*im
    freqHz = k * (sampleRate / fftSize)
    acc   += pwr * gradient(freqHz)     // interpolated colour lookup
    totalP += pwr
colour = acc / totalP                    // POWER-weighted average
height = peakAmp                         // absolute peak, clamped to 1
```

Plus a 48-point gradient (`main.c`) from 10Hz to 10.85kHz: deep red sub-bass → bright red ~250Hz
→ brown/olive low-mids → bright green ~700Hz-1.4kHz (vocals) → teal ~2.75kHz → blue from ~2.9kHz
→ brighter blue in the air band.

### Changes Made

- **Ported the gradient and the power-weighted average.** We hold three bands rather than a full
  FFT, so the gradient is sampled at each band's centre frequency and weighted by that band's
  power — the same computation at coarser resolution. Power, not amplitude: energy is amplitude
  squared, which is what lets a loud band actually dominate the blend.
- **Why this replaced additive RGB:** additive could only ever produce mixtures of three fixed
  hues. A gradient gives *continuous* colour — sub-bass and upper-bass are different reds, and a
  slice sliding from bass to mids sweeps through the ramp instead of stepping between primaries.
  That continuity was the remaining gap to the reference players.

### Reactivity, in two corrections

The owner asked for more reactivity, then that it was "too much… little shake when loud but not
always".

1. **Over-boosted first.** Raising the bloom to 1.15x with a 1.35x clamp pushed the playhead
   column past the panel height, so it **pegged at full height every frame and the swing became
   invisible** — measurably *less* reactive despite a larger multiplier. Caught by sampling the
   column height across frames (a constant 132 in a 132px panel). Headroom is what makes motion
   legible.
2. **Replaced constant motion with a transient shake.** The lane-wide "breathing" read as
   restless. Removed. The lane now sits still and jolts only when the level both *jumps* and is
   *loud* — kick/snare shape, not sustained pads — via an envelope follower with fast attack and
   slow release (0.55 / 0.12), decaying at 0.86/frame so the jolt clears before the next beat.
   Max ~3px: felt rather than seen.

### Tests

The "full-spectrum is brightest and least saturated" assertion was an invariant of the *additive*
model; under a weighted-gradient average, full-spectrum content averages toward the middle of the
ramp rather than summing to white. Replaced with the property the gradient actually provides:
sweeping content from bass to mids produces monotonically shifting, continuous hues. Also removed
`COLOUR_GAMMA`, dead after the model swap.

`tsc` clean · `eslint` 0 errors · 612 tests · build green.

### Verified live

Playhead column: **80–100px swing inside a 132px panel, no clipping**, and ~10px of vertical
offset variation confirming the shake fires selectively.

Sources: `turbo/libdjwaveform` (`djwaveform.c`, `main.c`); Serato Support "Track Overview Display".

### Still open

- Sidecar plumbing (Phase 3 remainder). Analysis still runs per-visitor in the browser.
- True per-bin FFT would give finer colour than three band centres; the gradient is ported and
  ready if that becomes worthwhile.
- Cover-art animation, pending from the owner.

---

## Phase 4 (fifth pass) — Audio-reactive ASCII cover art

Owner supplied the 21st.dev "Custom ASCII art" spec as the cover-art animation, to be
audio-reactive.

### Scope decision, stated rather than assumed

The supplied JSON pins **one** configuration. It selects `renderMode: characters`,
`shaderSource.preset: smoke`, `grayscale: 100`, `blurType: tilt`, `animStyle: shimmer`, and
enables only `vignette` and `filmGrain`; the other 24 render modes, 7 post-effects, lights, mask
and tone curve are all disabled in it. `AsciiCoverArt` implements that configuration faithfully
and does **not** implement the inactive branches — they would be dead code. The component
docblock records this so the omission is legible rather than looking like an oversight.

### Implementation

- **Procedural smoke**: seeded value-noise fbm with domain warping (the standard way to turn
  plain fbm into smoke), mapped through the four supplied colour stops.
- **Key performance decision**: the shader renders into an offscreen buffer at **one pixel per
  ASCII cell**, not full resolution. The ASCII pass only ever samples one value per cell, so
  full-res rendering and averaging would be pure waste. This is the main reason it holds 60fps
  over a live player.
- Tilt blur is approximated with gradient scrims and film grain with sparse dots rather than
  per-pixel noise — at this cell size both are visually equivalent to the real operations and
  roughly two orders of magnitude cheaper per frame.

### Audio reactivity

`level` and `bass` are sampled at the playhead from the **same** `useSpectralPeaks` analysis that
drives the waveform, so the art and the waveform respond to the same instant. Level drives
shimmer amplitude, glyph brightness and the animation clock; the low band adds turbulence, so an
808 visibly pushes the smoke. The hook is module-cached per track, so the second consumer is a
cache hit rather than a second decode.

### Placement

Per the owner: shown **only when the track has cover art** (without one the hero is already a
plain gradient and the effect would read as noise over nothing), on both the store preview drawer
and the Now Playing card, so the two surfaces share one visual language.

`tsc` clean · `eslint` 0 errors · 612 tests · build green. Verified live: the ASCII canvas renders
over the artwork and produces distinct frame signatures across samples, confirming animation.

### Still open

- Sidecar plumbing (Phase 3 remainder) — analysis still runs per-visitor in the browser.
- Reactivity of the ASCII layer was confirmed *animating*, but not that it visibly responds to
  loud passages specifically; that needs a longer observation than this session allowed.

---

## Phase 4 (sixth pass) — ASCII samples the artwork; shake removed; amber fixed

Three corrections from the owner.

### 1. "It does not interact with the cover art"

Correct, and it was a design error on my part: the effect rendered procedural smoke and ignored
the image entirely, so it was decoration floating *over* the artwork rather than a treatment
*of* it. The cover art is now the source the ASCII grid samples — the smoke field only
**displaces** where each cell reads from, so the artwork stays recognisable while the audio moves
it. Drawn in horizontal bands with per-band offsets rather than per-cell resampling: far cheaper,
and it reads as the image rippling.

Also fixed a real bug found by lint: the render loop had an empty dependency array, so changing
track kept the **previously loaded** image and the ASCII would show the wrong cover. `src` is now
a dependency; `level`/`bass`/`playing` stay out deliberately because they are read through refs so
the loop is created once rather than rebuilt per frame.

### 2. "Take away the shake"

Removed. The transient jolt added a pass earlier is gone; the playhead glow now scales with level
alone.

### 3. "Make sure the colours are the RGB colour" — the amber, again

Third report of amber, and the cause was structural rather than palette. A power-weighted
**average** across three coarse bands lands on the midpoint whenever two bands coexist: red (bass)
averaged with green (mids) is olive/amber. libdjwaveform avoids this because it averages over
hundreds of FFT bins where energy concentrates near a real spectral peak; with three bands the
average sits *between* them almost always.

Fixed by raising the weights to a dominance exponent (5) rather than plain power (2), so the
loudest band keeps its own hue while a close second only tints it. That recovers vivid red /
green / blue instead of averaging everything to mud.

`tsc` clean · `eslint` 0 errors · 612 tests · build green.

### Still open

- Sidecar plumbing (Phase 3 remainder) — analysis still runs per-visitor in the browser.
- The amber has now been reported three times against three different colour models. If it
  persists, the remaining lever is a real per-bin FFT rather than three bands; the gradient is
  already ported and would work unchanged.

---

## Phase 4 (seventh pass) — Single-hue waveform: "shades of one colour"

### Problem

Measured live before this pass: **88 distinct hues** across one waveform (the Serato-style
red/green/blue-by-frequency mapping from the previous pass). Owner: "make sure the rgb is more
harmonious and should be shades of one colour."

### Change

Replaced the multi-hue frequency gradient with a single fixed hue, encoding band content and
loudness as **lightness and saturation only**:

- **Hue = 33°**, matching `#c8a47a` — the warm gold already used everywhere in the app for the
  musical-key badge. Not an arbitrary choice: reusing an existing token means the waveform's
  exemption from the one-accent rule (principle 3) no longer fights the rest of the palette.
- **Tilt** (`(high − low) / total`, −1..+1) drives lightness: bass-dominant slices sit deep and
  saturated, air-dominant slices sit pale and soft — same hue throughout, only how dark/light.
- **Energy** lifts overall brightness so louder passages read brighter within that range.
- Per-band normalisation (each band against its own peak, not a global peak) is preserved from
  the prior model — without it, quiet hi-hats would read as pure black rather than a pale shade.
- Removed the ported Serato/libdjwaveform frequency gradient, `colorForFrequency`,
  `BAND_CENTRE_HZ` and the dominance-exponent blending entirely — dead code with no other
  consumers, confirmed by grep before deletion.

### Tests

Rewrote the colour tests that had asserted the multi-hue mapping (`bass=red / vocals=green /
hats=blue`) — that was testing exactly the behaviour just rejected. New coverage:
- **Converts every produced colour back to HSL and asserts the hue is within a few degrees of
  33°** across a genuinely varied input — this is the property that actually enforces "one
  colour," rather than trusting the implementation not to drift.
- Bass-dominant vs air-dominant slices differ in **lightness** (luminance sum), not hue.
- Per-band normalisation still lightens quiet highs rather than crushing them to black.

One test's first draft failed correctly: feeding `[1,0]` per band collapsed every band to the
same normalised value at index 0, because per-band peak-normalisation means a band always reads
1.0 at its *own* peak regardless of absolute level — an artifact of the test input, not the
implementation. Fixed by placing each band's peak at a different index.

`tsc` clean · `eslint` 0 errors · **604 tests** · build green.

### Verified live

Sampled the rendered canvas pixel-by-pixel and converted back to HSL: **7 distinct hues, all
30–36°** (a ±3° range around the target, well inside "one colour"). Sample RGBs ranged
`89,64,26` (deep bronze) to `128,88,39` (warm amber) — variation in depth, not in colour family.

### Still open

- Sidecar plumbing (Phase 3 remainder) — analysis still runs per-visitor in the browser.
- ASCII cover art's own colour ramp (`AsciiCoverArt.tsx`, unrelated file) still uses its own
  4-stop green/gold ramp from the supplied 21st.dev config and was not touched this pass — the
  owner's instruction was specifically about "the rgb" (the waveform).

---

## Phase 4 (eighth pass) — Unify ASCII cover art palette; fix a real blank-canvas bug

### Problem

Owner: "unify and make sure that the preview is working" — two asks. (1) `AsciiCoverArt`'s smoke
ramp still used its own 4-stop green→gold stops from the supplied config, not the single-hue
33° palette just adopted by the waveform. (2) Verify the preview (drawer waveform + ASCII cover
art) actually renders live, not just that the automated gate passes.

Live investigation on (2) found the ASCII canvas rendering fully transparent — every sampled
pixel `alpha=0` — despite the cover image loading successfully and `resize()` reporting valid
non-zero `cols`/`rows`. No console error ever appeared.

### Root cause (blank canvas)

A leftover `raf = requestAnimationFrame(draw);` at the tail of `drawInner` was scheduling a
second frame on top of the outer `draw()` wrapper's own scheduling (added earlier while adding a
try/catch to surface silent exceptions). Every successful frame therefore queued two more, so the
number of pending `requestAnimationFrame` callbacks doubled every frame — an exponential runaway
that starves the main thread within a couple dozen frames, well before Chrome's DevTools would
even flag it as a loop. The canvas never got to paint a frame before the thread was saturated.
Fixed by removing the duplicate scheduling call; the outer wrapper is now the only place `raf` is
reassigned.

### Change (unify)

Imported `WAVEFORM_HUE` and `hslToRgb` from `spectral-peaks.ts` (both now exported for this
reason) and rewrote `rampColor()` to compute HSL directly at hue 33° per call, same approach as
the waveform, instead of lerping pre-baked RGB stops (the RGB-interpolation hue-drift bug from
the previous pass, reapplied here and caught before it shipped).

A second, separate hue-fidelity bug was found and fixed in the same pass: the glyph "lift"
(audio-level brightness boost) was applied as `r * lift` / `g * lift` / `b * lift`, each clamped
to 255 independently. Whichever channel hit the ceiling first got capped while the others kept
scaling, distorting the R:G:B ratio — and therefore the hue — at high lightness/lift. Measured
live: glyph hues drifted as far as 153° despite `WAVEFORM_HUE` being a fixed 33°. Fixed by folding
`lift` into HSL lightness *before* calling `hslToRgb`, so hue can't drift regardless of brightness
— `rampColor(t, lift)` now returns the final colour directly, no post-hoc channel scaling.

### Verified live

Reused the earlier verification methodology — sample rendered canvas pixels, convert back to HSL,
don't trust the implementation. After the two fixes: canvas alpha is non-zero across the drawn
frame (confirmed via `getImageData`), and the fix eliminated the specific clipping-driven drift
(153° cases gone). Residual hue spread at glyph anti-aliased edges (compositing the gold glyph
fill against the `#03120E` near-black background necessarily blends toward the background's own
faint hue at partial-coverage pixels) remains, but this is inherent to canvas text antialiasing
over a differently-hued backdrop, not a defect in the colour computation itself — the pure
`rampColor` function is hue-invariant by construction (`hslToRgb` with one fixed hue). Confirmed
in the browser: opened `/store`, previewed "yeat synth" (has cover art), played it, and watched
both the waveform (gold, playhead-locked) and the ASCII cover art (visibly displacing with bass,
tinted gold, no longer blank) render correctly with no console errors.

`tsc` clean · `eslint` 0 errors · **604 tests** · build green.

### Still open

- Sidecar plumbing (Phase 3 remainder) — analysis still runs per-visitor in the browser.

---

## Phase 4 (ninth pass) — Audio reactivity was mathematically invisible

### Problem

Asked to verify the last features actually work. They rendered correctly, but measuring the
ASCII cover art's response to the audio showed it was **effectively static**: mean glyph
brightness moved only **6.5%** across several seconds of playing music, holding constant for
~6 s at a time.

The data pipeline was fine — the readout pill (fed by the same `db[]` array at the playhead)
updated ~4×/sec with genuine variation (−24.9 … −21.6 dB). The defect was the mapping.

### Root cause

Level was computed as `(db[i] + 45) / 45` — a **fixed −45…0 dBFS window**. Real mastered
material occupies a few dB near the top of that window, so:

| stage | range |
|---|---|
| track's actual dB | −24.9 … −21.6 (3.3 dB) |
| level after fixed mapping | 0.45 … 0.52 (7% of 0..1) |
| brightness after `0.75 + level × 0.45` | ~3% change |

The art *was* reacting; the maths compressed the reaction below visibility. This is the same
failure mode `normaliseBand` already guards against for the colour bands — an absolute scale
collapses real material into a sliver of the output range.

The identical expression was duplicated inline in **three** components (`BeatPreviewDrawer`,
`PlayerBar`, `SpectralWaveform`), so the waveform's reactive bloom was equally flattened.
Precisely the "logic inside React components can't be tested in isolation and gets silently
reverted" case CLAUDE.md rule 4 warns about.

### Change

Extracted to pure, Vitest-covered functions in `spectral-peaks.ts` and wired all three sites:

- `loudnessRange(db)` — the track's **own** loudness bounds, trimmed by *count* from each end.
  A percentile index was tried first and was wrong: 5% of 8 samples rounds to index 0, so it
  trimmed nothing and a single digital-silence frame still set the floor. The test for outlier
  rejection caught this before it shipped.
- `levelAtProgress(db, progress, range)` — O(1) per frame; the sort is memoised per track.
- `bassAtProgress(low, progress)` — also replaces `Math.max(...series)`, which throws
  `RangeError` on long series. A 200k-element regression test now covers that latent crash.

`MIN_DB_SPAN` is 3 dB, not 6: short-term variation inside a mastered mix is only a few dB, and
a larger floor would re-flatten the exact material this exists to reveal.

### Verified live

Same measurement, same content, after the fix: brightness spread **6.5% → 24%** (~3.7× more
reactive). Confirmed on the Now Playing card's ASCII canvas while the track played.

Measurement caveat, stated honestly: `getImageData` on a 348² canvas is expensive enough to
throttle the sampling timer to ~1 s, so this method cannot resolve sub-second changes. The 24%
figure is a floor on the improvement, not a full characterisation of the response curve.

`tsc` clean · `eslint` 0 errors · **612 tests** (7 new) · build green.

### Still open

- Sidecar plumbing (Phase 3 remainder) — analysis still runs per-visitor in the browser.

---

## Phase 4 (tenth pass) — Code-quality pass: the five improvements

Asked "how would you improve the code", then "do all". Five items, all landed.

### 1. Component/hook tests — the layer with zero coverage

`components/player` had 0 tests across 13 files; `components/store` 0 across 29. The pure
logic is well covered, but EVERY bug this project hit in the player was a **lifecycle** bug,
which the extract-to-`lib/`-and-test rule structurally cannot catch.

Added the repo's first component test setup (`jsdom`, `@testing-library/react`) and
`AsciiCoverArt.test.tsx` — 12 tests pinning each historical bug: duplicate rAF scheduling,
the CORS-blocked raw-R2 image load, the permanent resize bailout, the empty-deps stale cover,
plus the new suspend/wake behaviour.

**These were verified to actually fail against the broken code.** Reintroducing the duplicate
`requestAnimationFrame` turned 6 of the 12 red, including the one that pins it directly. A
regression test that has never been seen to fail is not evidence of anything.

### 2. Stale-analysis cache (a live bug, flagged in the plan doc and never fixed)

`useSpectralPeaks` cached on `trackId` alone in a module-level Map. Replacing a track's audio
while keeping its id served the OLD file's bands/dB/pitch for the rest of the session — a
waveform that disagrees with what you hear, uninvalidatable short of a reload. Now keyed on
track id AND audio URL, with the in-flight guard keyed the same way.

### 3. The empty catch (my own, from the previous pass)

The previous pass wrapped the draw loop in `try { } catch { /* swallow */ }`. That is precisely
what made the blank-canvas bug so expensive to find. Now: report the first failure through
`createLogger`, tolerate up to 10 transient ones (a mid-frame resize can legitimately throw),
then stop rescheduling rather than burn 60fps forever on a loop that cannot succeed.

### 4. The loop ignored both `paused` and reduced-motion

Only the clock `t` was frozen when paused — the full pipeline still ran 60x/sec: a
`getImageData` readback, ~1k `fillText` calls, two gradient allocations, hundreds of
`Math.random()` grain dots. On a public storefront the drawer can sit open indefinitely, so
this was pure battery drain, and **the film grain kept animating under reduced motion**, in
violation of the project's own hard constraint.

The loop now suspends when nothing is moving and is woken by state, size or image changes.
`prefers-reduced-motion` is also read live via a `change` listener instead of captured once at
effect setup, so toggling the OS setting now takes effect immediately.

### 5. `PlayerBar` (597 lines) split

Extracted `useNextTrackPreload`, `useAmbientCoverColor`, `usePlayerKeyboardShortcuts`, and —
the one that matters — `useAudioReactivity`, which both `PlayerBar` and `BeatPreviewDrawer`
now share. The triplicated dB mapping fixed last pass is now single-sourced by construction
rather than by discipline. 597 → 532 lines.

### Bonus: a NUL byte in source, and a guard for it

While writing the cache key, the NUL separator was written as a **raw 0x00 byte** into the .ts
file rather than an escape. `tsc`, ESLint, tests and build were all green — a raw NUL inside a
string literal is legal TypeScript — but `grep` classified the file as binary and silently
reported no matches when searching it for its own symbols, and `git diff` would have degraded
to "Binary files differ".

Fixed, then added `src/lib/source-hygiene.test.ts` scanning tracked sources for literal C0/DEL
characters. **Verified by injecting a NUL into an unrelated file** and confirming the guard
reports it with exact file, line and codepoint. Same rationale as the Tailwind modifier guard:
source text is the only place this class of defect is visible.

### Verified live

Store preview drawer renders correctly; no console errors. Component-specific probe of the
ASCII canvas: **byte-identical across 400ms while paused** (loop genuinely suspended), and
**changing while playing** — the intended behaviour on both sides.

Two earlier attempts at this measurement were confounded and discarded rather than reported:
a global rAF counter picked up every other animation on the page, and calling `audio.play()`
directly never flips the React `playing` prop, so the loop correctly stayed suspended and the
result looked like a bug. Only the third method isolates the component.

`tsc` clean · `eslint` 0 errors · **630 tests** (was 604; +26) · build green.

### Still open

- Sidecar plumbing (Phase 3 remainder) — analysis still runs per-visitor in the browser.
- `components/store` still has no component tests; only the player got them this pass.

---

## Upload crash fix + AI cover generation

### 1. The upload crash — reproduced, root-caused, fixed

Reported as "crashing when I was using it yesterday", no error text. Drove the real UI to find
it: a 258 KB WAV (single part) and a 6.7 MB WAV (true multipart) both uploaded cleanly, so the
happy path was not the problem.

The crash is on **restore**, not upload. `hydrate()` did
`JSON.parse(localStorage) as PersistedItem[]` and then read `p.completedPartNumbers.length`
straight off it. One entry missing that field throws.

That throw did far more damage than a broken tray. `UploadsTray` is mounted in
`DashboardGroupLayout`, so the exception propagated out of the layout and **took down every
dashboard route at once** — library, projects, sales, settings. And because the offending value
stayed in localStorage, it reproduced on every reload: an unrecoverable dashboard for anyone who
would not think to clear their site data by hand. Reproduced in-browser (screenshot of the
Next.js overlay pointing at `manager.ts:446`) before writing a line of the fix.

**Fix, two layers.** `lib/upload/persisted-uploads.ts` treats localStorage as the untrusted
input it is: normalise every field, salvage coherent rows, drop the rest, never throw. 13 tests,
including the exact crashing payload and a sweep of garbage inputs. Then
`WidgetErrorBoundary` — the app had **no error boundary anywhere** — around each always-on
widget in the dashboard layout, so no future fault in an accessory widget can blank the page
the producer is working on. `children` is deliberately left unwrapped: a genuine page error
should still surface.

Verified with the same localStorage payload that white-screened the dashboard: it now renders
fully and shows the salvaged row as "interrupted — re-pick the same file to resume from 0%".

### 2. Cover generator

The Cover Art Studio already had layers, an 8-colour palette and four art directions. Two
things were missing.

**The image layer was dead.** `ImageArtworkLayer.src` existed on the type but
`renderArtworkDocumentSvg` never read it — every image layer drew as the grey placeholder box
regardless. Any generated or uploaded artwork would have been invisible. Now renders a real
`<image>` with `xMidYMid slice`, plus SVG filters so the existing `duotone` /
`mineral-tint` / `high-contrast` treatments actually apply. 6 tests, including attribute-escape
on a crafted URL.

**AI generation** — `lib/cover/image-generation.ts` (pure: prompt building, provider
resolution, response parsing; 25 tests), `POST /api/cover/generate` (auth-gated — it spends real
money per call), and the `Media` tool panel, which was an unimplemented placeholder.

Design decisions worth recording:
- **Keys are server-side env vars only, never accepted from the browser.** A key posted from the
  client shows up in the network panel, in every proxy and error log on the way, and in this
  app's own request logging — and would sit in localStorage for any XSS to read. `GET` on the
  route returns availability booleans, never a key or a prefix.
- **Requesting an unconfigured provider errors rather than falling back.** Silently billing the
  other provider, and returning a different house style, is worse than failing.
- **"No text" is always appended to the prompt.** The studio composes titles as real text
  layers; generated lettering is malformed and would collide with the real title.
- **Generated bytes are inlined as a data URI for the layer.** The image lives on R2
  (cross-origin) and the SVG export path renders through `<img>`, which cannot fetch
  cross-origin — a bare URL would export a cover with the artwork silently missing while the
  on-screen preview looked right. The R2 URL is kept for attaching as the actual cover.

### Verified

Panel renders in the studio: provider warning with exact setup instructions, prompt box with six
style presets, colour-influence chips bound to the live palette, avoid field, correctly disabled
Generate button, empty state.

**Not verified: an actual generation round-trip.** No provider key is configured in this
environment and I did not ask for one. Prompt construction and both providers' response parsing
are unit-tested against captured shapes, and the request/error paths are written against the
documented APIs, but the first real call to OpenAI or Gemini has not been made.

`tsc` clean · `eslint` 0 errors · **674 tests** (was 630) · build green.

### Still open

- Sidecar plumbing (Phase 3 remainder).
- Generation is one-shot: no variations, no img2img, no aspect ratios besides square.

---

## Cover Art Studio — work-field UI + audio-reactive preview

Brief from the owner, sharpened before implementing: the artwork is the subject and every
control is subordinate to it; read like Photoshop crossed with a Jarvis HUD; continuous values
become sliders; text inputs only where language is genuinely required.

Measured starting point: the artwork occupied roughly a quarter of a 1512px viewport, wedged
between two permanently-pinned 20rem/19rem columns, with no sliders anywhere — every control was
a bordered chip or a number spinner at uniform contrast, so nothing had hierarchy.

### Sliders

`HudSlider` — thin track with a filled portion, small handle, live monospace tabular readout.
Built on a native `input[type=range]`, so the slider role, focus and the full keyboard contract
(arrows, Home/End, PageUp/Down) come from the platform instead of being re-implemented.

Kept the numeric field **alongside** the track rather than replacing it. Dragging is fast but
imprecise and several of these values need to be exact — matching tracking across two text
layers, setting rotation to precisely 0. Scrub or type, as Photoshop, Figma and every DAW do.

Converted by replacing the body of the existing `NumberInput`, so all twelve call sites — X, Y,
width, height, rotate, opacity, size, tracking, amplitude, stroke, smoothing — became sliders in
one change rather than twelve.

### Canvas dominance

Both panels now collapse from a HUD bar floating over the canvas (toggle, zoom, status), so the
artwork can take the whole field.

**A bug I introduced and caught in the browser:** collapsing with `display:none` blanked the
canvas entirely. A hidden grid item is removed from placement, so every later item slides one
column left and the canvas landed in the 0rem track. Collapsing to `w-0` keeps the item in the
grid; `inert` takes the hidden controls out of the tab order without removing them from layout.

### Audio-reactive preview

The image layer breathes with overall loudness and the waveform stretches with the bass, driven
by `useAudioReactivity` — the same analysis the player and store drawer use, so the cover reacts
to exactly the moment being heard. Multipliers are deliberately small (4.5% scale, 50% stretch):
this is a design surface, and a layer that jumps cannot be positioned accurately.

Gated on the studio's selected source actually being the playing track — otherwise the artwork
would pulse to an unrelated song, which is worse than static. That gate exposed a real gap:
there was no way to play the selected source from this screen, so the reaction was unreachable
in practice. Added an audition button and a level meter to the HUD, which required threading
`audio_url` through `CoverAttachOption` (already present in the `lean=1` column set, verified
before relying on it).

`prefers-reduced-motion` zeroes the reaction entirely — it is decorative movement. The new
`useReducedMotion` uses `useSyncExternalStore` rather than `useState` + `useEffect`: a media
query IS an external store, and that avoids a state write inside an effect while giving SSR an
explicit snapshot.

**Preview only.** The exported SVG/PNG is a still image; the reaction exists so the cover can be
judged against its track while being designed, not to bake motion into artwork.

### Also fixed

`ImageArtworkLayer.treatment` was dead alongside `src` — duotone / mineral-tint / high-contrast
were selectable but never rendered. Now backed by real SVG filters.

### Verified live

Selected a source, hit audition, sampled the artboard layer transforms: **10 of 10 samples
distinct**, image at `scale(1.0225)`, waveform `scaleY` moving 1.072 → 1.041 against the playing
instrumental. Panel collapse re-tested after the grid fix — canvas renders full-width.

`tsc` clean · `eslint` 0 errors · **674 tests** · build green.

### Still open

- Only the numeric controls became sliders; the source list and direction picker are still chip
  clusters and remain the densest part of the left panel.
- Zoom is still three fixed steps (16/22/30%) rather than a continuous control.

---

## Library rows + cover-art button colour

### Track rows: the stars/date overlap was arithmetic, not taste

Root-caused rather than nudged. The row grid gave the rating column **112px** while its contents
needed ~133px: five stars at 15px each (11px icon + 2px padding) = 83px, plus an 8px gap, plus a
badge slot with `min-w-[42px]` that reserved space even when there was no badge. The overflow
pushed left into the neighbouring 70px time column, so the stars sat on top of the date.

Fixed at the cause: time column 70 → 84px, rating column 112 → 148px, the badge slot no longer
reserves width when empty, and both the stars group and the badge are `shrink-0` so they can
never be squeezed back into the date again. Duration and date are `whitespace-nowrap`.

Verified by measuring the rendered geometry rather than eyeballing: columns resolve to
`40 / 538 / 371 / 84 / 148 / 32` and a pass over every adjacent pair found **0 overlaps**.

### Borders

Rows carried background tint only, so adjacent rows blurred together. Each row now has a 1px
border that also distinguishes its state: default `white/[0.07]`, hover `/[0.16]`, current
`/[0.18]`, selected `/[0.22]`.

### More information per row

Added a store/price marker: a listed track shows its lease price (`$100`) or `Listed`. This was
state the producer already owned but could only see by opening tracks one at a time — the wrong
way to answer "what have I actually listed?" across a 50-track library.

### Cover-art buttons

Two problems, not one. The studio used `#C7B89D`, a paler one-off rather than the app's real
accent token `#D4BFA0`. And **five** buttons were solid-filled — export, start-from-source,
analyze, attach, play — so five things competed as the primary action, which is a real part of
why the surface read as busy.

Retoned to `#D4BFA0` and applied the control language already written into
`docs/design-direction.md` principle 3: solid fill is reserved for ONE primary action per view.
Export keeps the solid accent; everything else became translucent
(`bg-[#D4BFA0]/[0.10]` + hairline border).

### Uploads re-verified

Uploaded a real 345 KB WAV through the actual UI after the earlier persistence fix: tray reports
`done`, zero unhandled rejections, `localStorage` clean.

### A dev-server red herring, recorded so it is not re-investigated

The console showed `Module not found: Can't resolve '@/hooks/useReducedMotion'` plus a
hooks-order warning. Both were stale: the hook file was created after the dev server had built
its module graph, and the hooks-order warning is the normal HMR artifact of changing a hook's
implementation (`useState` → `useSyncExternalStore`) while the component was mounted. A restart
plus a clean `next build` resolve the module fine, and the page renders — which a genuine
unresolved import would have prevented outright.

`tsc` clean · `eslint` 0 errors · **674 tests** · build green.

### Not done — needs the owner to disambiguate

- "different ways of portraying filters in library"
- "take away the special music library"

---

## Library: one filter control, Vision view removed

Both items were the owner's answers to the two questions left open in the previous pass.

### One control

The library had **two** controls governing the same result set: a pill row (All / Beats /
Instrumentals / Songs / Remixes / Offline) sitting above the list, and a `Filters` panel holding
genre, state, BPM, key, scale and rating.

That split was not only visual clutter — it made the active-filter badge wrong. `Filters` could
read "0 active" while the list was in fact narrowed to Remixes, because the count only ever knew
about its own half of the filtering.

`type` and `offlineOnly` moved into `LibraryFilters`, so:
- `hasActiveFilters` and `activeFilterCount` now see every facet,
- saved smart playlists carry type through `serializeFilters` instead of a sibling key,
- the standalone 40-line pill row is deleted.

Type renders as the first facet inside the panel. Offline is grouped with it but kept as a
separate toggle rather than a sixth type — it is a different axis (cached locally), and treating
it as a type is why selecting it used to silently clear the type selection.

Two compatibility details worth recording:
- Smart playlists saved before this change store type as a sibling `typeFilter` key. That legacy
  shape is still read and folded into the restored filters, so existing saved views keep working.
- The old Offline pill refreshed the cached-id list on click. That refresh is preserved as an
  effect on the facet, otherwise the filter could show a stale set for anything cached since page
  load.

### Vision view removed

`VisionLibraryView` — the recommendations/collections surface — was the **default** view, so the
library opened on a streaming-app style browse page rather than the producer's tracks. Removed
the render branch, the toggle and the import; default is now the track list.

Two incidental improvements fell out: the Vision and Portfolio toggles shared an identical
`Disc3` icon and were indistinguishable, and a saved `library-view` preference naming `vision`
now falls back to the list rather than rendering nothing.

### Verified live

Pill row gone, `FILTERS` badge present with an active count, Type facet inside the panel and
narrowing the list when Remixes is selected, view toggles reduced to List / Grid / Portfolio.

`tsc` clean · `eslint` 0 errors · **674 tests** · build green.

---

## Track rows: shared grid, hierarchy, quieter chrome (library + projects)

Owner: "improve the tracks UI in library and projects using all the skills possible." Loaded the
`frontend-design` skill, then made a deliberate call about it: this app already has a committed
aesthetic (dark warm, Akira/Synkopy/Panchang, `#D4BFA0`) documented in `design-direction.md`
with explicit "no new colours, no new font imports" constraints. So the skill's *craft* —
hierarchy, density, depth, motion, detail — was applied inside that system rather than used to
introduce a competing direction. The skill's own instruction is context-specific character, and
the context here is an established product, not a greenfield page.

### A regression I had caused, found while starting the work

The previous pass widened two row columns (70→84, 112→148) to stop the rating stars colliding
with the date — but that grid template was written out **by hand in three files**: `TrackCard`,
the library header and the project header. Only the row changed, so both headers were left
labelling the wrong columns.

Fixed at the root: `TRACK_ROW_GRID` is now exported from `TrackCard` and consumed by both
headers, so a column change can no longer desync from its labels.

Two traps inside that fix, both caught before shipping:
- The `md:` prefix is baked into the constant's value rather than applied at the use site.
  `md:${CONST}` assembles a class name at runtime, which Tailwind's scanner cannot see — it
  reads source text rather than evaluating it, so the CSS would never be generated and every row
  would collapse to one column.
- Adding a 1px border to rows changed their box model, so the flexible columns resolved ~1.2px
  narrower than the header's. Verified by comparing computed `grid-template-columns`, then fixed
  with a transparent border on the header. Now byte-identical on both surfaces:
  library `40 538.562 371.422 84 148 32`, projects `40 301.828 208.156 84 148 32` — different
  container widths, same resolution, which is what proves the shared constant rather than a
  coincidence.

### Craft

- **Title/metadata hierarchy.** Title and metadata sat 4px apart at near-equal weight, so a row
  read as one undifferentiated block. Title gains presence and tighter tracking; metadata becomes
  discrete cells with rendered hairline separators instead of a `' · '` string — BPM and key are
  what a producer scans for, and a run-on line makes them hunt. Rendered separators also mean a
  missing value cannot leave a dangling dot, which the string join did.
- **Rating quieted.** Five outlined stars on every row is permanent noise for a value most tracks
  never set. Unrated rows reveal the control on hover/focus; rated rows always show it, because
  a rating IS information. Each star also gained an `aria-label` and `aria-pressed` — they were
  unlabelled buttons before.
- **Playing state.** A 2px white inset bar was easy to lose in a long list. The playing row now
  carries an accent edge and faint accent tint from `#D4BFA0`, so it reads as lit; selection
  stays neutral so the two states never look alike.

### Verified live

Header/row alignment measured on both surfaces (identical computed column tracks), playing row
visibly distinct, stars absent on unrated rows and present on rated ones.

`tsc` clean · `eslint` 0 errors · **674 tests** · build green.

---

## Track UI, second pass: labels, grid view, dead code

Continued from the row work. Three findings, all things the previous pass exposed rather than
created.

### Header labels described the wrong columns

Widening and re-sharing the grid fixed *alignment*, but the labels themselves were still from an
older layout. Column 3 was labelled "Tags · Rating" while holding tags and the store/price
badge; column 5 was labelled "State" while holding the rating stars and the offline/stems badge.
So the rating column was labelled "State" and the word "Rating" sat above tags — on both the
library and project headers. Now "Tags · Store" and "Rating".

Worth noting the library's "Rating" label is also its sort control, so the mislabel meant the
sort button and the column it sorted did not agree either.

### Grid view was left behind

The list row got the accent playing-state last pass; the grid card still used white, so the same
track looked like a different state depending on which view you were in. Aligned to `#D4BFA0`.

More seriously, the grid card's four-bar playing equalizer ran `animate-pulse` with **no
`prefers-reduced-motion` gate at all**. AGENTS.md names the vinyl spin, particle text and cosmos
fades as motion that must be disabled; a pulsing equalizer is the same category and had been
missed. It now renders static bars under reduced motion — still communicating "playing", just
not animating — via the `useReducedMotion` hook added for the cover studio.

### Dead code from the previous pass

Removing the Vision view left `VisionLibraryView.tsx` orphaned — 259 lines with no remaining
consumer, confirmed by grep before deleting. It also contained two more ungated `animate-pulse`
uses and an `animate-spin-slow`, so deleting it removes that debt rather than requiring it to be
fixed.

### A console red herring, again

The dev console reported a JSX syntax error in `library/page.tsx:1258`. It was stale buffer from
the moment mid-edit when the header's `className="..."` had been opened as a template literal
but not yet closed. Confirmed stale three ways: `tsc` clean, `next build` clean with zero
"Syntax Error" occurrences, and the page rendering. Recorded because this is the second time
buffered dev-server output has looked like a live failure.

`tsc` clean · `eslint` 0 errors · **674 tests** · build green.

---

## Track UI, third pass: the playlist header, and a guard for the whole class

### The worst instance of the duplicated-grid bug

Auditing the remaining `TrackCard` consumers turned up the playlist detail page, which was worse
than the two headers fixed earlier. It declared its own table:

    grid-cols-[32px_32px_1fr_90px_72px_110px_110px_32px]   (md: 9 cols, lg: 10)

…above rows that are `TrackCard`, which renders **six**. They could not line up at any
breakpoint. The labels described a layout that no longer existed either — `Type`, `BPM · Key`,
`Added` and `Tags` named columns `TrackCard` does not draw, so `Added` and `Tags` labelled
nothing at all. This predates the recent column work; it is what the earlier passes' duplication
was hiding.

Repointed at `TRACK_ROW_GRID` with labels matching the real cells: `# / Title / Tags · Store /
Time / Rating`. Verified live — header and rows both resolve to
`40 301.828 208.156 84 148 32`.

That makes four surfaces (library, projects, playlists, producer) consistent, with zero
hand-written row templates remaining.

### A guard, because this class of bug is invisible to the normal gate

A misaligned grid is valid code that merely renders wrong — `tsc`, ESLint, the tests and the
build were all green through both incidents. `track-row-grid.test.ts` now asserts:

1. `TRACK_ROW_GRID` bakes in its `md:` prefix (a runtime-assembled class is invisible to
   Tailwind's scanner, so the CSS would silently never be emitted).
2. No other file restates the column template.
3. No file renders `<TrackCard>` beneath a hand-written row-like grid.

**The guard found a fourth file on its first run** — the producer page. That turned out to be a
false positive worth recording: it renders `TrackCard` in a card gallery and separately has a
`[280px_1fr]` sidebar layout. So assertion 3 needed a real definition of "row header" rather
than "any px grid": four or more tracks with at least two fixed px widths. That matches the
playlist's eight-column table and leaves two-track page layouts alone.

Then confirmed the guard is not vacuous by reintroducing the original playlist header verbatim —
it failed and named the file — before restoring.

`tsc` clean · `eslint` 0 errors · **677 tests** (3 new) · build green.

---

## Priority 1 — Sidecar v2 plumbing: analysis moves off the visitor's device

Phase 3's *pure* half had been built long ago and then stranded: `band-filter.ts`,
`pitch.ts`, `BandsFile`, `BANDS_SLICES` and `extractPeaksAndBands` all existed and were correct.
`extractPeaksAndBands` had **zero callers**. So every visitor to the public store was still
pulling the audio and running three `OfflineAudioContext` renders in their own browser to derive
numbers the server could have computed once. This pass is the missing wire.

**Migration 105** adds `tracks.bands_url` plus a partial index on
`(created_at) WHERE bands_url IS NULL AND audio_url IS NOT NULL` so backfill scans stay cheap
and shrink as the catalogue is converted. A separate column rather than extending `peaks.json`:
peaks are uploaded `immutable, max-age=31536000`, so editing them in place would serve stale CDN
copies for up to a year, and amplitude-only consumers shouldn't pay for a ~3x payload.

**Storage.** `uploadPeaksSidecar` and a new `uploadBandsSidecar` now share one
`uploadJsonSidecar` — the two differ by a filename suffix, and copy-pasting 55 lines of
placement logic (local-dev fallback, private `r2://` refs, legacy public URLs, cache headers) is
precisely how the duplicated-constant bugs earlier in this project happened.

**One helper, six call sites.** `buildAndUploadSidecars` wires extraction to upload with an
explicit failure policy: peaks are load-bearing so failure is reported; bands are an enhancement
so failure is logged and swallowed — a bad spectral pass must never fail an upload, it just
means the client falls back to analysing locally. Wired into upload/complete, legacy upload,
peaks regenerate and backfill.

**The backfill filter was the trap.** It selected `.is('peaks_url', null)`. Left alone it would
have skipped the entire existing catalogue — those tracks all have peaks and none have bands —
so the backfill would report success while converting nothing. Widened to
`.or('peaks_url.is.null,bands_url.is.null')`, and pinned with a test that asserts the exact
filter string. (Static string, no interpolation, so the PostgREST `.or()` footgun in CLAUDE.md
does not apply here.)

**Client fast path.** `useSpectralPeaks` takes an optional `bandsUrl` and, when present, fetches
one `force-cache` JSON instead of decoding. A malformed or missing sidecar falls through to the
original in-browser path, so a bad sidecar degrades to "slower", never "no waveform".
`parseBandsSidecar` validates before trusting: all four series must share one index space,
because the client looks them up with a single slice index and a short array would read
`undefined` mid-render. 7 tests.

`bands_url` is threaded through `Track`, `StoreTrack`, `/api/store`, `/api/store/[id]`,
`/api/tracks`, `useAudioReactivity`, the preview drawer and the player — without that the fast
path is unreachable.

Three existing backfill tests broke and were updated rather than worked around: the Supabase
mock had no `.or()`, and the route's mocking seam moved from `extractPeaks` +
`uploadPeaksSidecar` to `buildAndUploadSidecars`.

`tsc` clean · `eslint` 0 errors · **685 tests** · build green.

### Required before this helps in prod

1. Apply migration 105 on Supabase.
2. Run the backfill (`POST /api/tracks/peaks/backfill-all`) to convert existing tracks.
   Until then every track still has `bands_url = null` and takes the old in-browser path — the
   change is safe but inert.

---

## Priority 2 — Free-download leads: making the list legible

### A correction to the assessment that prompted this

I reported that `store_free_downloads` was "captured and never used". Investigating properly
turned up two corrections worth recording:

1. The free-download route **already upserts a contact** (`category: 'buyer'`,
   `buyer_pipeline_status: 'new_lead'`, `onConflict: 'email'`). So leads were not being thrown
   away. "Nothing reads the table" was true; "the list goes nowhere" was overstated.
2. On this database the table **does not exist at all** — migration 037 was never applied. So
   nothing is being captured here in the first place.

### A silent failure the investigation exposed

The insert was wrapped in `try/catch` with the comment "non-fatal if table doesn't exist yet".
That catch can never fire: `supabase-js` RESOLVES with `{ error }` rather than throwing. The
failure was invisible because nothing inspected `.error` — the `try/catch` only looked like it
was handling it, which is worse than no handling, because it reads as deliberate. Now the result
is checked and a missing table is logged with the migration to apply.

This is the same shape as the `catch {}` in `AsciiCoverArt` earlier in this project: a swallowed
error that made a real defect invisible for far longer than it should have been.

### What was built

- `lib/crm/free-download-leads.ts` — pure aggregation, 15 tests. A lead is a PERSON, not a
  download: rows are collapsed by normalised email, so the same address in different casing is
  one lead and repeat downloaders surface as `3x` rather than three rows. Sorted by most recent
  activity, not volume — someone following up wants who is warm *now*.
- `GET/POST /api/store/free-downloads`. Owner scoping is via a join through `tracks.user_id`,
  because the table only stores `track_id`; without that join the endpoint would leak every
  producer's list on a multi-tenant deployment. POST only promotes addresses that actually
  appear in the caller's own download list — otherwise it would be an arbitrary
  contact-injection endpoint. Idempotent, so re-running after a partial failure is safe.
- `FreeDownloadLeads` panel on `/contacts`, rendering nothing when the list is empty rather than
  showing an empty shell.

Promotion is explicit rather than automatic: someone who took a free beat has not opted into
outreach, and auto-filling the CRM with them would corrupt both its meaning and its pipeline
statistics.

### Verified

Panel correctly renders nothing on this database (no table, no leads). The API returns a clean
error rather than a 500 crash. Aggregation is covered by unit tests rather than by a live list,
since there is no data here to exercise it.

`tsc` clean · `eslint` 0 errors · **700 tests** (15 new) · build green.

### Required before this does anything in prod

Apply migration `037_store_free_downloads` if it is not already applied there. The panel is
inert without it — and, more importantly, no leads are being recorded at all until it is.

---

## Mobile track rows + a regression I introduced and then removed the cause of

### The regression: a schema-coupled read path emptied the library

Adding `bands_url` to the `select(...)` lists in the previous pass made the app hard-depend on
migration 105. On this database — where 105 is not applied — the entire tracks query failed with
`column tracks.bands_url does not exist`, and the dashboard rendered **"LIBRARY · 0"** with 57
tracks sitting in the database. On the public store the same change would have emptied the
catalogue.

Caught in the browser, not by the gate: `tsc`, ESLint, 700 tests and the build were all green,
because a column that exists in code and not in the database is not a type error.

**The fix is not a retry, it is removing the coupling.** Both sidecars are written by
`uploadJsonSidecar` to the SAME object key with a different suffix, so the spectral URL can be
DERIVED from `peaks_url`, which the read paths already select:

    …/abc.mp3.peaks.json  →  …/abc.mp3.bands.json

`bandsUrlFromPeaksUrl` (in its own dependency-free module, so it is importable from client
components and tests without dragging in the R2 SDK) replaces the column on every read path. If
the file is not there the fetch 404s and the client falls back to local analysis — exactly the
degradation that was designed in. The column still exists and is still written, because the
backfill needs it to know which tracks are done; nothing *reads* it.

Also added `lib/db/optional-columns.ts` (`isMissingColumnError`,
`selectWithOptionalColumns`) with 7 tests, and used it on the tracks route. It deliberately does
NOT retry on unrelated failures — turning a permissions or connection error into a silent
partial success would be worse than the original bug.

Library verified back to 57 tracks, no console errors.

### Mobile track rows

Below `md` the tags, time and rating columns are all `hidden`, so a phone showed a title and
nothing else — while the project's stated direction is that mobile mirrors web. Rather than
force five columns into 375px, the row continues onto a second line carrying the same
information: duration and date (the Time column), the store/price marker, offline state, and the
rating as a single numeral rather than five tap targets too small to hit accurately.

Verified at 375px: the line renders and reads e.g. `1:20 | AUG 2 | ★5`.

`tsc` clean · `eslint` 0 errors · **712 tests** (12 new) · build green.

---

## Priority 3 — Dialog semantics for hand-rolled overlays

### What the audit actually found

My assessment said "33 modals without `role="dialog"`". Investigating corrected that: the shared
`ui/Modal` and `ui/Drawer` primitives are **already correct** — focus trap, Escape, focus
restore, `role="dialog"`. The problem is ~29 hand-rolled `fixed inset-0` overlays that predate
them and bypass the primitive entirely.

A meaningful share of those are dropdowns, option menus and sidebars, which are `role="menu"`
and must NOT trap focus — trapping in a menu strands a keyboard user inside a popup they
expected to tab out of. So "migrate all 29 to Modal" would have been the wrong instruction as
well as a risky one.

### Approach

`useDialogBehavior` gives an existing overlay the three things it is missing — Escape, focus
trap, focus restoration — in three lines, without touching its markup or layout. Rewriting each
overlay onto `ui/Modal` is a large behavioural change with real regression risk; this is a
retrofit. New work should still use `ui/Modal`.

`trapFocus: false` is provided precisely so menus can take Escape and focus restore without the
trap.

Applied to the buyer-facing `FreeDownloadModal` first (it is on the public store, so a keyboard
or screen-reader visitor reaches it before anything in the dashboard), then
`ImportContactsModal` and `AddFromLibraryModal`.

### A real bug the tests caught

The first implementation filtered focusable elements with `offsetParent !== null` to skip hidden
controls. That is **wrong for this exact use case**: `offsetParent` is null for any
`position: fixed` element — which is precisely what a modal panel is — so it would have excluded
every real control in the dialog and left the trap pinning focus to the panel itself.

It surfaced as three failing tests, and it would have been invisible in review: the filter reads
as obviously correct. Removed; the selector already excludes `[disabled]` and `tabindex="-1"`,
and a stray hidden control in the cycle is a far smaller problem than a trap that skips the
buttons.

Also fixed a stale-ref hazard flagged by lint rather than suppressing it: the cleanup read
`panelRef.current`, which React may already have detached by then, silently skipping focus
restoration. The node is now captured inside the effect.

9 tests cover each behaviour, including that Tab is NOT intercepted mid-dialog (only the edges
wrap, or the dialog becomes impossible to move through) and that `trapFocus: false` genuinely
does not trap.

`tsc` clean · `eslint` 0 errors · **721 tests** (9 new) · build green.

### Remaining

~26 overlays still bypass the primitive. The hook makes each a three-line change, but they need
categorising first — dialog vs menu — because applying a focus trap to a menu is worse than
leaving it alone.

---

## Transformation 1 — Discovery engine

Owner asked for features that transform the application rather than repair it, and chose the
discovery engine. The reasoning: this app is an excellent vault and storefront, but the only
people who could ever reach the store were people who were sent a link. Beats are titled
`151 BPM G# MIN BELLEOMETRY @uche2crazyyy` — how a producer finds a file, not how a rapper finds
a beat — and the storefront had **one** indexable page for the entire catalogue, no sitemap and
no robots.txt.

### What shipped

- **`lib/store/discovery.ts`** — pure, 21 tests. Derives search phrases the catalogue can
  honestly answer from data already stored: genre tags, mood tags, track type, BPM buckets.
  `Trap` → `Trap Type Beat` → `/store/type/trap-type-beat`.
- **`robots.ts`** — did not exist. Points at the sitemap and explicitly disallows the tokenised
  per-buyer routes (`/store/download`, `/store/projects/access`, `/share`) rather than relying on
  auth alone, since those URLs would be crawlable if one ever leaked via a referrer.
- **`sitemap.ts`** — did not exist. Every store-listed track plus every discovery page.
- **`/store/type/[slug]`** — a SERVER component, deliberately. The rest of the store is
  client-rendered, which is fine for an app but means a crawler sees an empty shell. The whole
  value here is that the track list is in the HTML.

### The design constraint that matters

`MIN_TRACKS_PER_TERM = 3`. A term only becomes a page when enough real tracks match it. A page
promising "drill type beats" that shows two unrelated results wastes the visit, and thin pages
get demoted anyway — so the honest behaviour and the effective one coincide.

Generation and matching are separate functions, with a test asserting that every generated term
matches at least the threshold and that its count equals what the page will actually render.
Without that property a "Trap" page could list tracks that are not trap.

The sitemap and the landing routes read the catalogue through **one** shared loader, so the
sitemap can never advertise a URL that would 404 — repeatedly pointing crawlers at dead links is
how a site loses trust.

### Verified live

- `robots.txt` and `sitemap.xml` both serve; 9 URLs including the generated term pages.
- `/store/type/instrumentals` returns 200 with `<title>Instrumentals — Uche2crazyyyy</title>`,
  an accurate description ("5 instrumentals by…"), a canonical URL, and **five `/store/<id>`
  anchors present in the raw HTML with no JavaScript executed** — the property the whole feature
  exists for.
- An unknown slug returns 404 rather than an empty page.

Only two terms generate today because only ~5 tracks are store-listed and the threshold refuses
thin pages. That is the intended behaviour, and the surface grows automatically as the catalogue
and its tagging do.

`tsc` clean · `eslint` 0 errors · **742 tests** (21 new) · build green.

### Where the remaining upside is

Genre and mood tags drive the richest terms, and most of the listed catalogue is untagged — so
tagging is now directly worth money rather than tidiness. A per-track "search title" field
(distinct from the display title) would let the beat pages themselves target the same phrases;
that needs a migration.

---

## Transformation 1b — Bulk auto-tagging: feeding the discovery engine

The discovery engine shipped, then immediately revealed its own bottleneck: landing pages are
generated from genre and mood tags, and almost nothing in the catalogue is tagged. So the store
generated two pages and stayed effectively invisible.

`suggestTags` already existed and was already good — confidence-scored genre/mood suggestions
derived from BPM, energy, danceability, valence and acousticness, with human-readable reasons.
But it was wired only into `TagPicker`: manual, one track at a time. Fifty-seven tracks meant
fifty-seven decisions, which is why none had been made.

### What shipped

- **`lib/audio/bulk-tagging.ts`** — pure, 14 tests. Plans what to tag without writing anything.
- **`GET/POST /api/tracks/auto-tag`** — preview and apply, owner-gated.
- **Library toolbar affordance**, sitting beside the existing "Analyze N".

### The decisions that make it safe on a whole catalogue

- **A confidence floor of 0.7.** The costs are asymmetric: a missing tag costs one landing page,
  a wrong tag puts a beat on a page it does not belong on — which wastes the visitor and makes
  the page read as spam. The threshold therefore favours silence.
- **Plan is separate from write.** The producer sees what will happen first. Bulk-editing a
  catalogue with no preview is how people end up undoing work by hand.
- **Manual tags are never touched**; the plan only ever ADDS.
- **The toast reports discovery pages gained, not tags written.** Tags are the means; the reason
  to run this is search visibility, and reporting only a tag count would hide whether the action
  achieved anything.

### A real flaw the tests caught

The cap started as "at most 4 tags per RUN". The idempotency test failed and exposed why that is
wrong: a track with five strong suggestions gains four now and the fifth next time, so repeated
runs creep past the very limit the cap exists to enforce. Now it bounds the track's TOTAL tags,
which makes the cap real and makes re-running genuinely converge — important, because this is
meant to be safe to run after every upload batch.

### Verified live

`GET` against the real catalogue returns **114 tags across 47 tracks, 10 skipped**, with genuine
reasoning (`"BPM 142 fits UK Drill range (138–145)"`, confidence 1.0). The button renders as
"Auto-tag 47".

**Not applied.** Tagging changes what appears on the public store, so the write is left as the
owner's click rather than performed automatically.

`tsc` clean · `eslint` 0 errors · **756 tests** (14 new) · build green.

---

## Workflow critique + sell-readiness panel

Asked for a critique of the UI and workflow, then to apply it. Judged the app against one
question: how many steps, across how many screens, from "I made a beat" to "someone can buy it"
— and does the app ever say you stopped short?

### Findings

1. **Upload is a dead end.** `DropZone` marks the card done, clears it after four seconds, and
   stops. The beat is untagged, unpriced and unlisted, and nothing says so. The happy path ends
   before the step that makes money.
2. **Selling one beat spans three screens.** Upload in `/library` → toggle `store_listed` in
   `/store-editor` → set price in `/library/[id]`. No breadcrumb between them.
3. **The only quality feedback is scoped to the wrong set.** `getStoreEditorAttentionIssues`
   inspects LISTED beats. Unlisted ones — the majority — are structurally excluded from the one
   mechanism that could tell you they are incomplete.
4. **The library buries its subject**: hero card, upload row, four stat cards, section header,
   filter row and dropzone all precede the first track.

### Applied: findings 1 and 3, which are the same absence

`lib/store/readiness.ts` (pure, 20 tests) computes what stands between each beat and a buyer,
and `SellReadinessPanel` renders it in the LIBRARY — directly after the dropzone, which is the
moment a producer would otherwise assume the job is done.

Design choices worth recording:
- `hasDefaultPrice` respects the `creator_profiles` price fallback, so a track without its own
  price is only flagged when there is no default either. Flagging all 57 when a perfectly good
  default exists is noise, and noise is what makes a checklist ignored.
- Blockers are ordered by how many tracks they affect — the order in which one bulk fix pays off
  most.
- Each blocker carries a REASON ("Appears on no discovery page, so search cannot find it"), so
  it reads as a diagnosis rather than a chore list.
- Rows link straight to `/library/[id]`, where every blocker can be fixed — rather than sending
  the producer to a third screen.

### A correction to my own model, caught by running it

The first version reported **"57 beats not earning, 0 ready to sell"** — while five beats were
genuinely listed and priced, just without covers. That is false, and an overstating diagnostic
is one the producer learns to ignore.

Split into HARD blockers (`not-listed`, `no-price` — literally unpurchasable) and conversion
issues (`no-cover`, `no-tags`, `no-metadata` — findable/convertible, but buyable). The headline
now counts what nobody can buy, the sidebar counts what IS purchasable, and hard blockers render
louder than soft ones. Verified live: "…nobody can buy · 2 purchasable".

### Also recorded

Third instance this session of stale dev-server console output looking like a live failure — a
duplicate-identifier parse error persisted in the buffer after the source was already correct.
`tsc` and a restart both confirmed it stale.

`tsc` clean · `eslint` 0 errors · **776 tests** (20 new) · build green.

### Not applied

Findings 2 and 4 — collapsing the three-screen listing flow, and the library's top-heavy
hierarchy — are larger structural changes that deserve their own pass rather than being folded
into this one.

---

## Notifications and popups — toast queue policy

333 `toast.*` call sites, and the store appended every push unconditionally with no cap and no
deduplication. Two consequences reachable in normal use:

- A batch reporting per-item failures stacks one card per item. Twenty failures cover the
  screen, and the oldest scroll out of reach before they can be read.
- A retry loop firing the same message renders it repeatedly. Five identical "Could not save"
  cards convey nothing one card and a count would not.

### What shipped

`lib/ui/toast-queue.ts` — pure, 14 tests. Queue *policy* extracted from the Zustand setter,
because policy inside a setter cannot be unit-tested and this project's rule is that untested
logic gets silently reverted.

- **Cap at 4 visible.** Dropping from the FRONT: the oldest card has been readable longest, and
  the newest describes what just happened.
- **Deduplication by what a user can see** (kind + title + description, ignoring id and
  duration). A repeat bumps a count and moves to the end so it reads as the most recent event.
- **Dedupe returns the EXISTING id**, so a caller holding an id to dismiss later still dismisses
  the right card.

The public API is unchanged, so none of the 333 call sites were touched.

### Three defects fixed alongside

- **Duplicate timers.** A deduped push previously would have scheduled a second timer against
  the same id, dismissing a card mid-read. Timers are now tracked in a map and only scheduled
  for genuinely new toasts.
- **Timer leak on manual dismiss.** Dismissing left its timer pending. Now cleared.
- **`aria-atomic="true"` on the live region.** That re-announces the ENTIRE stack on any change,
  so adding a third toast made a screen reader read all three again from the top. Replaced with
  `aria-relevant="additions"` — each card is already its own status/alert.

### Added

Hover and focus pause auto-dismiss (`hold`/`release`). A 3.5s toast carrying a description was
easy to lose halfway through reading, and a toast with action buttons could vanish while being
tabbed to. Release restarts the full duration rather than resuming a remainder, since the
pointer left because reading finished.

### Verification — stated precisely

Verified: `tsc` clean, `eslint` 0 errors, **790 tests** (14 new) covering cap, dedupe, ordering
and id preservation, build green, and the library renders normally (59 tracks) so the store
rewire caused no regression.

**NOT verified live: the count badge and hover-pause on screen.** I could not reliably trigger a
toast through the UI in this environment — a JS-dispatched click on the copy-link button does
not produce one (clipboard needs a real gesture), and the browser renderer crashed mid-attempt.
The queue behaviour behind them is unit-tested; their rendering is not.

---

## 2026-08-05 - Closing out the preview-player plan's remaining phases

Working from a self-audited punch list of everything still outstanding from the original
`flickering-weaving-music.md` plan plus every ad-hoc request made since. Explicitly declined:
a scripted type-scale collapse and radii/tokenization sweep across 375+175 files — this
codebase has one documented incident of a scripted Tailwind migration causing 144 dead classes,
and "don't script this" is the standing lesson.

### Reduced-motion source guard

Hand-fixing the same bug class three times in one session (an ungated `animate-pulse` /
`animate-bounce` shipped on a new "now playing" indicator) is what a source guard is for. A
targeted grep for the two utilities (excluding `animate-spin`, which is always a functional
`Loader2` spinner) found **14 real ungated sites**, not the 8 I'd tracked going in — six more
turned up once I ran the grep across the whole tree instead of trusting my running list:
`contacts/[id]` `EngagementPill`, library's `MiniTrackCard`, the producer profile page's
`TrackCard`, `store/download`'s now-playing dot, `store/[id]`'s now-playing dot, and the legacy
`share/[token]` equalizer. All 14 gated behind `useReducedMotion()`, matching the existing
`TrackGridCard.tsx` pattern.

New guard: `src/lib/ui/reduced-motion.test.ts`, same convention as `tailwind-classes.test.ts` —
scans tracked source for `animate-(pulse|bounce)` and fails on any line without `reducedMotion`
in it, with a documented allowlist for genuinely transient loading feedback (skeleton
placeholders, an actual stem-processing overlay, an auth-verification spinner) that isn't the
ambient-decoration bug class this guards against.

### localStorage JSON.parse audit

Of 20 `JSON.parse` call sites in `src`, most already catch parse errors — but three caught the
*parse* exception while trusting the *shape* of whatever came back, then handed it straight into
`useState` for a `.map()`/`.filter()` in render. That's the exact `persisted-uploads.ts` crash
class: valid JSON, wrong shape, uncaught `TypeError` on render. Fixed `playlists/page.tsx` and
`projects/page.tsx`'s `loadRecentIds()` and `SendBeatModal.tsx`'s `loadTemplates()` with
`Array.isArray` + per-item shape guards. The rest (store pages, `lib/dnd.ts`) already had the
risky operation inside the `try`, so a wrong shape was already caught, not a live bug.

### Plain-icon transport (design-direction.md's still-open "preview player rebuild")

Removed the filled/solid play-circle transport from all three "beat preview player" surfaces:
`PlayerBar`'s mini-pill and expanded Now Playing card, `BeatPreviewDrawer`, and
`ShareTrackDetailsDrawer` (both its cover-hover button and inline player button) — replacing
`bg-white`/accent-filled discs with icon-only buttons per the spec's explicit rule: *"Icon-only
controls carry no fill at rest — prominence comes from size and spacing, not a filled disc."*
Verified live: Now Playing card renders with the size-only transport and the live dB/Hz/note
readout, click toggles play/pause correctly.

### `ui/Modal.tsx` radius, and the rest of the translucent-control audit

`Modal.tsx`'s panel was `rounded-2xl` (16px) against the doc's 20px vocabulary — fixed. Audited
`BeatCard`, `StoreListView`, `CartDrawer`, and `store/checkout/page.tsx` expecting more residue;
found almost all of it was already migrated in an earlier pass this session, and the only
remaining solid-white buttons are legitimate single-primary-action exceptions (floating cart
pill, empty-cart CTA, checkout's Pay button). Found and fixed the one real miss: checkout's
step-1 numbered badge was still `bg-white text-black` while its sibling step-2 badge two
sections down had already been migrated — a solid-fill status badge, forbidden by the doc's own
rule. Brought it in line with translucent + border.

### Dialog semantics retrofit — 22 overlays

`useDialogBehavior` (Escape, focus trap, focus restoration) had been applied to 3 of ~29
hand-rolled overlays going into this session. Audited the rest via a research pass, correctly
splitting dialogs (full trap) from menus/popovers (Escape-only, `trapFocus: false` — trapping a
dropdown strands keyboard users inside something they expected to tab out of), and retrofitted
all 22 reachable ones: `LinkPopup`, the profile preview slide-over, `OfferModal`,
`ActivityPanel`, `CommandPalette` (reconciling its own combined keydown handler down to just the
⌘K toggle), `TopBar`'s mobile drawer, `PlayerBar`'s Now Playing overlay, both playlist/project
folder-select modals, both playlist/project options menus (plus their tags sub-modals — and a
real bug caught in passing: the rename input's local Escape didn't stop propagation, so
canceling a rename would have also closed the whole menu once the document-level Escape handler
existed), `DeliveryPackButton`, `TemplatePicker`, the share-variant `CartDrawer` (removing its
manual Escape effect), `ContentShareModal`, `ShareTrackDetailsDrawer`, `ShareCardModal` (removing
manual focus/Escape logic — confirmed its close button is DOM-first, so autofocus behavior is
unchanged), `StoreSidebar`'s mobile filter sheet, `TrackDetailsDrawer`, and
`DrawerActionList`/`DrawerStemOverlay`.

Skipped 3 components with zero call sites anywhere in `src/` (`ProjectShareModal.tsx`,
`ShareModal.tsx`, `BeatMatchModal.tsx` — likely dead, superseded by `ContentShareModal`/
`QuickShareModal`; flagged separately rather than spending retrofit effort on unreachable code)
and `GlassPage.tsx` (its `fixed inset-0` divs are decorative `-z-10` background layers, not
overlays).

### Exclusive-sale reservation

Went in expecting to build an atomic claim from scratch. Found the atomic conditional
`UPDATE ... WHERE exclusive_sold = false ... RETURNING` guard against the double-sale race was
**already correctly implemented** in the webhook, comparing returned rows to detect which buyer
lost the race — no new migration needed there. The actual gap: it tries to flag the loser via
`license_purchases.needs_refund_review`, a column that was never migrated (referenced only in
the webhook, nowhere else in the repo), so the flag silently no-opped and nothing ever surfaced
it on `/sales`.

Fixed with migration `106_license_purchases_refund_review.sql` (idempotent, mirrors the existing
`needs_stems_upload`/052 pattern), wired the column through `/api/sales`, added an owner-gated
`POST /api/sales/resolve-refund-review` (acknowledgement only — **no Stripe refund API call
anywhere in this change or this repo**; refunding stays a manual producer action via the
existing Stripe-dashboard link), and added a red "Needs refund review" badge + "Mark reviewed"
button + status filter to `/sales`, mirroring the existing "Awaiting stems" pattern.

**Migration 106 must be applied on Supabase before this is live in prod.**

### Verification

`tsc` clean · `eslint` 0 errors (95 pre-existing warnings, none introduced) · **791 tests**
passing · `npm run build` green after every phase above.

---

## 2026-09-17 - Next-steps audit and its fixes (PRs #39–#45)

Started from an audit of the whole app (tsc, vitest, eslint, npm audit, route coverage, migration
ledger, cron schedule), then fixed what it found. PRs #34–#38 landed between the previous entry
and this one without log entries.

### Fixed
- **Share-link checkout** (#39, #43). It sold exclusive rights on beats with no WAV or stems,
  and ignored the share's own settings: revoked, expired, sales disabled, password, and which
  tracks the share contains. All enforced now (`lib/share/checkout-access.ts`). Playlist and
  single-track shares could never sell, because the seller was read only from `projects`.
- **Uploads** (#39). Processed in `after()` from `/api/upload/complete` instead of waiting for the
  daily 3-job cron. Stale `processing` locks older than 15 minutes are reclaimed.
- **Scheduled drops** (#39). Vercel Hobby only allows daily crons, so a drop set for 18:00 went
  live at 06:00 UTC the next day. `.github/workflows/frequent-crons.yml` runs every 15 minutes
  once the `CRON_SECRET` and `APP_URL` repo secrets exist.
- **Checkout abuse** (#40). Durable rate limits per IP and per email: each call queues
  abandoned-cart emails to the typed address.
- **Local store** (#42). `local-store.ts` and the storage modules imported bare `fs`, which the
  Turbopack alias turns into an empty stub on the server, so no-database mode read nothing.
  Now `node:fs`.
- **Contact import** (#43). `xlsx` replaced by `exceljs`, which must be in
  `serverExternalPackages`: bundled, `graceful-fs` hits the `fs` stub and the build fails. The
  preview handler parsed uploads without authentication.
- **Erasure** (#44). Now covers all 13 tables holding a buyer email, via `buildErasurePlan`.
  Producer-only (`requireProducer`), because buyers share Supabase auth.
- **Cart drawers** (#45). Email and promo inputs had no accessible label. Removed
  `ShareModal`, `ProjectShareModal` and `BeatMatchModal`, which had no importers.

### Added to CI
Lint (errors block), and a Playwright job against `e2e/fixtures/store-db.json` in local-store
mode: 4 pass, 2 skip, because the project and playlist detail routes need Supabase.

### Corrections worth recording
- The audit first claimed store checkout never flagged exclusive sales missing stems. Wrong:
  it blocks them with a 409. The real gap was the share route.
- #43 claimed the share price and discount columns didn't exist. A read-only production probe
  showed they do, added outside migrations. Migration 114 records them; it's a no-op on prod.

### Production state (read-only probe, 2026-09-17)
107–111 in effect; **112 and 113 not applied**; 114 is a no-op. No purchase has ever gone
through a share link. See `supabase/MIGRATIONS.md`.

### Open
- Migrations 112–114, and the `CRON_SECRET` / `APP_URL` repo secrets: waiting on the owner.
- CSP is still Report-Only. Reports go only to Vercel logs, and enforcing needs a decision
  on statically rendered pages.
- `/api/store/beat-match` has no UI caller since `BeatMatchModal` was removed.

## 2026-09-20 — Session matching, store filter correctness, filename credits

Prompted by a read of `splicedd` (a Tauri sample browser) for techniques worth
porting. Its Splice access layer — a hidden webview on `splice.com` to clear
Cloudflare, plus an XOR descrambler for preview MP3s — was deliberately NOT
ported: illegal, and web-impossible regardless. What was worth taking is its
`project.ts`, which is pure and has no Splice IP in it.

### New pure modules
- **`lib/audio/key-normalize.ts`** — one canonical key/scale spelling.
  `tracks.key` is unconstrained TEXT written by three sources that disagree:
  the filename parser emits the flat the producer typed, `analyze.server`
  indexes a sharps-only table, Essentia emits its own. `lib/store/filters.ts`
  compared them as lowercased strings, so **every track stored as `Bb` was
  invisible to a filter for `A#`** — and the facet sidebar offers both
  spellings, because it lists the distinct values in the column. Normalising
  now happens at the write boundary (`merge.ts`) and on read (the filter), so
  existing rows are fixed without a backfill.
- **`lib/audio/session-match.ts`** — `keyFit` / `tempoFit` /
  `previewAdjustment`, adapted from splicedd's `project.ts`. Loops fold to
  half- or double-time past a ×√2 stretch, √2 being the ratio at which
  stretching up and stretching down are equally severe. Built on the existing
  Camelot table in `lib/audio/harmonic.ts` rather than a second copy. Nothing
  consumes it yet — the session-context UI is the next piece.
  splicedd's second branch, varispeed-repitching one-shots to the session key,
  was NOT ported: every track here is a finished arrangement.

### Store filter correctness (the real bug)
`bpmMin`/`bpmMax`, price and favourites were applied **only in the browser**,
over `tracks` — the pages fetched so far. On a catalogue larger than one page
they searched a slice and presented it as the whole answer, while
`/api/store/facets` advertised the range of the entire catalogue. Now sent to
the server (`lib/store/server-filters.ts`, pure + tested). Two semantics had to
be reproduced exactly or the move would change what buyers see:
- a track with **no BPM is kept** by a BPM filter (`bpm.is.null` is the first
  `.or()` arm);
- a null `lease_price_usd` means "inherit the profile default" (mig 021), not
  free — so the default is read early, and when it can't be read the filter
  errs towards **including** unpriced tracks, because the browser pass narrows
  them a moment later whereas a wrongly excluded row never reaches the page.

The wishlist lives in the buyer's own browser, so "favourites only" sends
`?ids=`. An empty list is not the same as no filter: it matches nothing.
`catalog-scale.test.ts` now asserts the BPM filter finds all 66 matching
fixture tracks rather than the 80-row page.

### Filename credits
`lib/upload/title-metadata.ts` now reads collaborators — `prod. by`,
`produced by`, `feat.`, `ft.`, `featuring`, `w/`, `with` — with roles, split on
`&`, `,`, `x`, `and`. Extraction runs BEFORE the BPM and key passes, so
`Drift (prod. by Gm) 92` credits Gm instead of reading a key.

**`Cardo x Metro type beat` is deliberately not a collaboration.** In this
corpus the `x` convention names who a beat should SOUND like; crediting them
would put strangers on the producer's own catalogue. `x` only separates names
inside a credit a marker already opened. There is a test pinning this.

Stored by **migration 115** (`track_collaborators`) — a join table, not a
column, because a collaborator is a person who recurs across tracks and that is
what later allows "everything I made with X" or a link to a `contacts` row.
Writes are replace-then-insert scoped to `source = 'filename'`, so a re-parse
never accumulates the credits of every name a file ever had and never deletes
one the producer typed. `persistTrackCollaborators` never throws: an unapplied
migration costs the credits, not the upload.

### Open
- **Migration 115 is not applied**, and neither are 112/113. See
  `supabase/MIGRATIONS.md`.
- Nothing reads `track_collaborators` yet — no UI, no API route.
- `lib/audio/session-match.ts` has no consumer yet.

### Phase 3 — the session context, wired

`lib/audio/session-match.ts` now has consumers.

- **`hooks/useSessionContext.ts`** — Zustand + persist, `antigravity-session-context`.
  localStorage rather than `creator_profiles`, for the reason
  `lib/notifications/desktop.ts` gives for its own preference: this describes
  the machine the producer is sitting at, and the session open on the studio
  Mac is not the one open on the laptop.
  Deliberately **not** a filter. Setting a tempo marks what fits and leaves the
  catalogue intact; `matchTolerance` only widens what counts. A session that
  silently hid two thirds of the library would be abandoned in a day.
  `clear()` resets tempo and key but keeps tolerance and `previewInSession`:
  "stop matching this session" is not "forget how I like matching to behave".
- **`components/nav/SessionContextControl.tsx`** — the TopBar pill. That is the
  only always-visible chrome available: a second TopBar row is not, since the
  hub dropdowns replaced one. Tap tempo (`lib/audio/tap-tempo.ts`, pure and
  tested — span over interval count, not a running mean of gaps, so one late
  tap barely moves it), ½ / 2×, a piano-octave key picker, Make relative,
  tolerance, and the preview toggle. The pill narrows to its icon on a phone
  rather than disappearing.
- **`components/tracks/SessionFitMarkers.tsx`** — per-row ✓ / ⇄ / ½× / 2×.
  Renders nothing at all when no session is set, so the row is untouched for
  anyone not using it. Every marker carries a label; none depends on colour.
- **Player** — `SimpleAudioEngine` applies `previewAdjustment` as
  `playbackRate` with `preservesPitch`, in its own effect AFTER the source
  effect, because loading a source resets both to their defaults; setting them
  beside the `src` assignment silently does nothing.
  `SessionTempoBadge` says so whenever the preview is not at the track's own
  tempo — otherwise a 92 BPM beat auditioned in a 140 BPM session reads as a
  140 BPM beat, and the catalogue the producer thinks they have is not the one
  they have.

Two defects the tests caught, both invisible to `tsc` and a green build:
- The pill's accessible name was the session value alone ("140 BPM · F minor"),
  which says what the value is and never what the control is. Named explicitly.
- The tempo field mirrored the store into state and corrected it in an effect —
  the cascading-render pattern React's lint rule exists to catch, and a lint
  **error**, which blocks CI. It keeps a draft only while being edited; the
  rest of the time the store is the value, so a tap or ½ / 2× needs no syncing.

### Still open after Phase 3
- Migration 115 unapplied (with 112/113). Nothing reads `track_collaborators`.
- No keyboard auditioning: ↑/↓ are already bound globally to volume
  (`usePlayerKeyboardShortcuts.ts:49`), so it needs arbitration between the two
  owners rather than a second window listener.
- `SessionFitMarkers` is on the library row only — not the store's
  `BeatListRow`, and not `TrackGridCard`.
## Library page — home content out of the catalogue list (2026-09-20)

`/library` is two surfaces behind one toggle: **Browse** (a home page) and **All tracks**
(the vault list). The home content was rendered in both, so in All tracks the producer
scrolled past a hero, a quick-action row, four tiles linking to other pages, the section
header, the toolbar, the smart-playlist strip, the cross-surface digest and the sell
readiness panel before reaching the first track. On a laptop that is the whole fold spent
on things that are not the catalogue.

The four hub tiles, `ActionDigestPanel` and `SellReadinessPanel` now render only as home
content, under one `showHomeContent` flag. Nothing was deleted and nothing moved page.

`showHomeContent` is `effectiveBrowseMode === 'sections' || isMobileViewport`, not just the
former: mobile has no Browse mode (the toggle is `hidden sm:flex` and the mode is forced to
`'all'` at line 901), so gating on Browse alone would have dropped the digest and the
readiness panel from phones entirely. Where that content belongs on a phone is a separate
question; this change does not answer it and does not regress it.

The hero, the quick actions (Upload / New release) and the toolbar stay in both views —
they are how work starts, not where it is reported.

Verified with `tsc --noEmit`, `next build` and `vitest` (193 files, 2075 tests). The
dashboard is auth-gated, so there is no preview screenshot.

### Note for the next agent
`npm run build` fails in a fresh worktree with `Missing API key … new Resend(...)` from
`/api/email`, which is module-scope construction, not a code defect — the worktree has no
`.env.local`. Copy it from the main checkout.

## Control language — chips, badges and dead hovers (2026-09-20)

First real slice of `docs/design-direction.md` item 1. Solid `bg-white` went from **288
across 100 files** to **169 across 78**, and what was converted was chosen by category,
not by grep count.

**Converted.** Every tab, toggle, filter chip and pagination control now uses the spec's
active treatment (`bg-white/[0.14] border-white/30`, text at full white) instead of a solid
white fill: library browse/view toggles and pagination, sales and analytics tabs, analytics
date presets and genre chips, project and playlist filter bars, the tag pickers, the track
details drawer tabs, contacts pagination, and the `/store` mobile Filters button and
Favorites-only toggle — the last two carried the exact `text-black bg-white font-semibold
shadow-md` migration signature the spec names as residue. Count badges are now hairline
pills (`border-white/20 text-white/70`) per "status badges are text + hairline border":
library and analytics filter counts, the calendar day count, the contacts toolbar badge,
the sales pending-offers badge and three share cart badges.

**Deliberately not converted.** Primary-action buttons. "One solid-white action per view"
cannot be decided by grep, and several views legitimately have one — checkout, the floating
cart pill, Google sign-in, Save profile, the exclusive-license Buy button. That half needs
a view-at-a-time pass and is called out as such in the doc.

**Out of scope, and worth knowing before the next pass.** The `/store` type chips and the
applied-filter cluster set `background-color` inline from the *producer's* storefront accent,
which defaults to white. They look like violations in a screenshot and in a computed-style
dump. `design-direction.md` principle 3 exempts the accent picker explicitly. Leave them.

### Two defects found on the way
- **45 controls whose hover fill equalled their rest fill** (`bg-white … hover:bg-white`),
  including the storefront Checkout and Add-to-cart buttons. Valid Tailwind, compiles fine,
  and the `transition-colors` beside it transitions nothing — the control is simply dead to
  the pointer. Same migration residue: the rule rewrote rest and hover to the same white.
- **4 elements with two hover fills at once** (`hover:bg-white/90 hover:bg-white/80`), on the
  three auth pages and `BatchActionBar`. Tailwind emits both rules, so the winner is decided
  by stylesheet order rather than class order and the author's intent is unrecoverable.

Both are now guarded in `lib/ui/tailwind-classes.test.ts`, which scans quoted class strings
rather than whole lines — a line may hold a ternary whose two branches legitimately name the
same colour. The guard was written and watched fail on all 45 BEFORE the fix, because the
repo bans scripted styling migrations except behind a guard test.

Verified with `tsc`, `next build`, `vitest` (2077), and by running the storefront against
`e2e/fixtures/store-db.json` in the browser: the Favorites-only toggle computes to
`bg white/0.14` + `border white/0.3` when active.

### Note
Running the storefront locally needs `ENABLE_LOCAL_STORE=true` and the fixture copied to
`data/db.json`; a `.env.local` pointing at real Supabase makes the e2e storefront tests skip
rather than fail, which looks like passing. `data/db.json` and `.claude/launch.json` are both
tracked — restore them afterwards. `next dev` re-adds its block to AGENTS.md; revert it.

## Radii vocabulary in the UI primitives (2026-09-20)

`docs/design-direction.md` item 3, which is explicitly ordered: fix the primitives *before*
the pages, "or the drift comes back". That ordering is the whole point here — a `Card` at
16px is not one wrong component, it is the wrong radius arriving on every page that adopts
it. `Card`, `ListRow`, `MediaCard` and `ProductList` are imported by only 2–6 files each
today, so this cost almost nothing now and would have cost a sweep later.

- 16px → **12px** (cards): `Card`, `ListRow`, `CoverEditor`, `Skeleton`, and `MediaCard`'s
  `sm:` bump, which took the cover to 16px only above the `sm` breakpoint.
- 6px → **8px** (controls): `Dropdown`'s trigger, `ColorPicker`'s swatch and hex field,
  `Slider`'s value tooltip, `Toaster`'s action button, `MediaCard`'s corner badge,
  `Skeleton`'s avatar.
- 24px/22px → **20px** (modals, heroes): `ProductList`, `Toaster`, and `Drawer`'s bottom
  sheet. `Card`'s outer wrapper said `rounded-[1.25rem]`, which is 20px already — respelled
  so the vocabulary is greppable.

The doc claimed `Modal.tsx` was 16px. It is already `rounded-[20px]`; someone fixed it and
the doc kept the stale claim. Corrected there.

`lib/ui/radii.test.ts` guards the primitives. Tailwind's near-misses are what make this
invisible in review: `rounded-md` is 6px, `rounded-2xl` 16px, `rounded-3xl` 24px — each one
degree off a real token. Allowlisted, with the reason written next to each: `rounded-full`
(a pill's radius is its height, not a step on the surface scale), `rounded-t-full` (the
gloss gradient inside the glass buttons), `rounded-[inherit]` (overlays taking their
parent's shape), and `rounded-[3px]` (the 15px colour swatch — at 8px it reads as a circle,
which is the one shape a swatch must not be).

The guard scans quoted class strings, not lines: "rounded" appears in these files' prose
too, and the first draft reported `ActionMenu`'s "inset, rounded highlight" comment and
`ListRow`'s "rounded container" comment as violations. It was also checked in the other
direction — reverting `Card` to `rounded-2xl` makes it fail with that exact class named,
because a guard that has never failed is not known to work.

**Scoped to `src/components/ui/` on purpose.** The pages still hold many off-vocabulary
radii; a guard that fails on day one is a guard people skip.

Verified with `tsc`, `next build` and `vitest` (194 files, 2078).

## Token layer realigned to the app's measured palette (2026-09-20)

Groundwork for `design-direction.md` item 6. The migration it asks for — tokenise 175 files
of hardcoded hex — **was not safe to perform**, and finding out why was the work.

The token layer did not describe the app. `--bg-card` resolved to `#181815` while 135
components hardcode `#0D0D0A`; `--bg-page` resolved to `#0B0B0A` against 300 uses of
`#090907`. Converting a literal to its "equivalent" token would therefore have *changed
that surface's colour*, app-wide, while looking like a no-op refactor in review.

It was already shipped, not hypothetical. About 34 sites use the tokens today — `ui/Card`,
`Modal`, `Drawer`, `Field`, `EmptyState`, and the sales / analytics / calendar / contacts
pages — so every one of those panels rendered a full shade lighter than the hand-rolled
panels beside it. Measured on `/dev/design-system` in the browser: **three different
near-blacks painting at once** — `rgb(9,9,7)` and `rgb(13,13,10)` from literals, and
`rgb(11,11,10)` from the token-driven `<body>`, which was lighter than the panels sitting on
it and darker than the cards.

**Decision (the producer's, asked explicitly): the literals are the palette, the tokens were
wrong.** CLAUDE.md's measured table and AGENTS.md's design-system table both already declare
`#090907` / `#0D0D0A`, and CLAUDE.md warns that a value copied from the variables "lands
off-palette against its neighbours" — which is precisely what was measured. The alternative
(keep De Roche graphite, convert 435 literals) is a whole-app restyle, not a refactor.

Changed in `:root` only, at the semantic layer rather than the `--dr-*` primitives, so the
source scale survives and `[data-theme="de-roche-archive"]` keeps its own overrides:

- `--background-primary` → `#090907`
- `--surface-primary` → `#0D0D0A`
- `--surface-hover` → `var(--dr-black-900)` `#11110F`, the next step on the ramp and an
  existing primitive rather than a fourth invented near-black. The old value
  (`--dr-basalt-750` `#282722`) was four steps up and read as a grey flash on hover.

The unused `--bg-*-hsl` triples were brought into step too. Nothing consumes them, but an
unused declaration that disagrees with reality is how this drifted in the first place.

Verified in the browser: dark resolves to `#090907` / `#0d0d0a` / `#11110f` with the body at
`rgb(9,9,7)`, the third near-black is gone, and toggling `data-theme="de-roche-archive"`
still inverts to paper `#eee8dd` — the light theme was not touched. Plus `tsc`,
`next build`, `vitest` (2078).

### The migration is unblocked, not done
`#090907` ⇄ `var(--bg-page)` is now a genuine no-op, so tokenising can go surface by surface.
Two things the next pass needs:
- **Only surfaces are safe.** `--text-primary` is `#E6DED1` where components write
  `text-white/80`, and `--border-default` is a warm `#282722` against `border-white/10`.
  Those tokens are still a shade away from the app and need the same treatment first.
- **Opacity modifiers on hex literals** (`bg-[#090907]/90`, `bg-[#0D0D0A]/60`) are a separate
  population. Check how `bg-[var(--bg-page)]/90` compiles in this Tailwind version before
  converting them; the plain literals are the safe ones. Six live in `components/ui` alone,
  two of them modified, which is why the primitives were left on literals this pass rather
  than half-converted.
## Notifications verified end to end (2026-09-21)

Asked to confirm the notifications feature works. It mostly does — the route, the badge
arithmetic and the OS-notification selection rule are all sound and already covered by 23
unit tests. Three things were wrong, and the first had been wrong since the feature shipped.

**1. Realtime was inert.** `TopBar` has always run
`useRealtimeTable({ table: 'notifications' })`, but `notifications` was never added to the
`supabase_realtime` publication — migration 064 created the table and no migration ever made
it a publication member. Postgres therefore never broadcast its changes and that subscription
has done nothing since day one. The bell only ever updated on the 60-second poll sitting
beside it, so a sale could go unseen for up to a minute and its OS notification was late by
the same amount. It degraded quietly instead of breaking, which is exactly why nobody caught
it: the poll is a deliberate fallback and `desktop.ts` fires from whatever the poll returns,
so everything still arrived, just slowly. `116_notifications_realtime.sql` fixes it, mirroring
`012_realtime_comments.sql`.

**Numbered 116, not 115** — `115_track_collaborators.sql` already exists on branch
`claude/code-review-agent-integration-cdf964`. The house rule to run
`git log --all -- supabase/migrations/` before naming is what caught it.

**2. "Opened links" notifications do not exist.** Both AGENTS.md and CLAUDE.md said opened
share links surface as notifications. Nothing writes one: the Resend webhook records
`beat_sends.opened_at` / `link_clicked_at` and stops there. Exactly three things create a
notification row — a completed purchase, a buyer offer, and a fulfilment alert. Both docs
corrected; the feature was not invented to match them, because nobody asked for it.

**3. `PATCH` validated the body before authenticating.** A signed-out caller got a 400 about
their payload instead of a 401, and untrusted JSON was parsed for callers with no business
there. Reordered.

### Route tests added
`api/notifications/route.test.ts`, 11 cases, pinning the two regressions this endpoint has
already suffered — the badge counted from the rendered page (so it undercounted past 20 while
the unbounded "Mark all read" cleared rows the producer never saw), and opening the panel
firing `read_all` (so glancing at one sale read every other). Neither is visible in a
screenshot. The auth-ordering test was checked against the pre-fix route and fails there, so
it is known to test what it claims.

Verified with `tsc`, `next build` and `vitest` (195 files, 2089).

### Not done
Migration 116 is written but **not applied** — still waiting on `SUPABASE_DB_URL`. Merging is
safe without it: the poll is the existing behaviour, so the code does not depend on the
migration, it is just slower until applied.

## Overlay keyboard behaviour (2026-09-21)

`design-direction.md` item 5. The doc said 21 hand-rolled overlays, 19 without Escape, 20
without a focus trap, all 21 without `role="dialog"`, and flagged it as a behaviour change
needing sign-off. **Those numbers were badly stale.** 27 components already carry
`role="dialog"`, and `ContactHistoryDrawer` had been rebuilt on `ui/Drawer` — it only
appeared in a scan because it *describes* the old `fixed inset-0` pattern in a comment.

Four real gaps, and the interesting part is that they are not all the same kind of thing:

- `QuickShareModal` is a genuine dialog. It now has `role="dialog"`, `aria-modal`, a focus
  trap and focus restoration via `useDialogBehavior`.
- The folder popovers in `PlaylistFilterBar` and `ProjectFilterBar`, and the New-release menu
  on `/library`, are anchored popovers and menus. They get Escape and focus restoration with
  **`trapFocus: false`** — trapping an anchored menu strands a keyboard user inside a popup
  they expect to Tab out of, which is the rule `useDialogBehavior` states in its own header.

All three of those closed **only** on an outside click. A keyboard user who opened one had no
way to dismiss it.

### The guard caught its own false negative
`lib/ui/overlay-behavior.test.ts` flags a `fixed inset-0` scrim carrying a dismiss handler
when the file has no dialog behaviour. The first version also accepted a `ui/Modal` /
`ui/Drawer` / `ui/Popover` **import** as proof — and passed, because `/library` imports
`Drawer` for its filter sheet while separately hand-rolling the release menu with a bare
scrim. A file-level import proves nothing about the particular overlay being scanned, so the
check was narrowed to the hook alone; it then failed on `/library`, which is how that fourth
gap was found at all.

It strips comments first, for the `ContactHistoryDrawer` reason above. `DropZone` (a drop
target with no focusable content, `aria-hidden` when inactive) and `GlassPage` (two `-z-10
aria-hidden` background washes) are allowlisted with their reasons.

Verified with `tsc`, `next build` and `vitest` (196 files, 2090).

### Still open on item 5
The release menu is now dismissable but is still a hand-rolled menu, not `ui/ActionMenu`, so
it has no arrow-key navigation. Converting it is a separate change — `ActionMenu` brings its
own grouping model and keyboard indices, and it deserves its own pass rather than riding
along with an accessibility fix.

## Preview player: verified, not rebuilt (2026-09-21)

`design-direction.md` item 2. Like item 5, the open-work list was behind the code — the
rebuild had already happened. `player/SpectralWaveform.tsx` renders the spec'd player on a
canvas, backed by `useSpectralPeaks` and `lib/audio/spectral-peaks.ts`, and is wired into all
three surfaces the section names: `PlayerBar`, `store/BeatPreviewDrawer` and
`share/ShareTrackDetailsDrawer`.

Checked against each spec bullet in a browser, on `/store` with `e2e/fixtures/store-db.json`,
rather than by reading the source: cover art anchors the panel with the waveform below it and
never painted over it; the waveform is continuous and mirrored, not discrete bars; the
playhead is a thin line; elapsed sits left with remaining (`−3:30`) right; transport is plain
glyphs with no filled play disc; and the drawer carries exactly one solid-white primary
action (Lease $30), which is what the control language asks for.

One deliberate divergence from the written spec, already documented in the component: the
playhead is fixed at centre and the waveform scrolls past it, rather than a line travelling
across a static waveform. The reason given is that over a three-minute beat a travelling
playhead is a progress bar, not a transport. Left alone — the code's argument is better than
the doc's bullet, and the doc now records the divergence instead of implying a defect.

### A false alarm worth recording
The storefront first rendered "No beats in the store yet" while `/api/store` returned two
listed tracks, which looked like a serious public-storefront regression. It was not: the dev
server was still compiling, and the page populated fully a few seconds later. Worth knowing
before someone else chases it.

It did surface something real, though. `e2e/storefront.spec.ts` asserts
`cards.first().or(empty).first()` — **the empty state passes** — and the other two storefront
tests `test.skip` when no cards are present. So a genuine catalogue regression would leave CI
green with 2 passed and 4 skipped. That is worth tightening, but it is a change to the test's
contract and belongs in its own pass, not smuggled into a verification note.

## Type scale: the small end collapsed (2026-09-21)

`design-direction.md` item 4. Principle 2 asks for fewer sizes per screen; app-wide there
were **28 distinct** `text-[Npx]` values, most of the mass between 7px and 13px. A one-pixel
step is invisible in isolation and obvious in aggregate — two labels a pixel apart in the
same panel read as a rendering bug, not a hierarchy.

Did exactly what the doc named as highest-leverage, and no more:

- **`12px → 11px`**, 295 occurrences across 108 files. 11px was already the dominant body
  size (626 uses against 295), so this moves the minority onto the majority rather than
  inventing a value.
- **`7px → 8px`**, 11 occurrences — below the smallest real step.

The 7–13px band is now five steps: 8, 9, 10, 11 (body), 13. `lib/ui/type-scale.test.ts`
guards it, written and watched fail on all 112 files first, per the ban on unguarded scripted
styling migrations.

### The doc's own numbers were off
It named `store/[id]` and `sales` at "9 distinct sizes each". `sales` was 9 and is now 8.
`store/[id]` was **8**, and the count overstates it either way: three of those are
`text-[28px] sm:text-[36px] md:text-[48px]` **on one line** — a single responsive heading
counted as three styles. Its remaining `32px` is the price figure on a licence tier, which is
deliberately distinct from the track title. Nothing to collapse there; corrected in the doc
so the next pass does not chase it.

Verified by rendering `/store/track-demo-002` against the fixture and measuring computed
`fontSize` on every leaf text node: **seven distinct sizes**, dominated by 11px and 9px, no
12px. Plus `tsc`, `next build` and `vitest` (197 files, 2091).

### Deliberately not done
Headings above 13px — 14, 15, 16, 17, 18, 20, 22, 24, 28 and up. Collapsing those is a visual
judgement per surface rather than a rule, so the guard stops at 13px rather than banning
sizes nobody has agreed a replacement for. A guard that encodes an unmade decision is how you
get a test people skip.

## The storefront e2e spec could not fail (2026-09-21)

Flagged while verifying the preview player and fixed here.

`e2e/storefront.spec.ts` was written to skip cleanly on an empty store, so that a dev
pointing it at a fresh Supabase still passed. Reasonable — except the leniency also applied
in **CI, where the store is not unknown**: the workflow copies `e2e/fixtures/store-db.json`
over `data/db.json` and runs with `ENABLE_LOCAL_STORE=true`, guaranteeing two listed, priced
beats.

So in CI the first test accepted `cards.first().or(empty).first()` — **the empty state
passed** — and the other two called `test.skip()` when no card appeared. A regression that
emptied the catalogue (a broken query, a bad filter default, a crashed render) reported
"2 passed, 4 skipped" and went green. **The suite could not fail for the one reason it
exists.**

Now the spec knows whether it is seeded, from the same env var the server reads, so the two
cannot disagree about which data is loaded. When seeded it asserts the fixture — producer
name, exactly 2 cards, empty state absent — and `missingPrecondition()` throws with a message
naming the fixture instead of skipping. When not seeded, every previous escape hatch is
intact, so a brand-new Supabase still passes.

Checked in both directions, which is the only way this claim means anything:
- seeded, healthy fixture → **4 passed / 2 skipped** (was 2 passed / 4 skipped)
- seeded, all tracks unlisted → **all 3 storefront tests fail**, with the count assertion
  reporting `Expected 2, Received 0` and the other two naming the fixture

The 2 remaining skips are the project and playlist detail tests, which need real Supabase.
That skip is legitimate and already documented in `ci.yml`; the expected counts are now
written there too, so "green with extra skips" is recognisable as the failure it is.

## Type scale: the headings (2026-09-21)

The other half of item 4. Base heading sizes went from **13 distinct to 9** — 14, 16, 18,
20, 24, 28, 32, 40 (the H1 named in CLAUDE.md), 48, plus one 88px display glyph.

Merged `15 → 14` (23 occurrences), `22 → 20` (7), `34 → 32` (4), and the singletons
`17 → 16`, `30 → 28`, `46 → 48`. 36 occurrences across 29 files. Each merged size sat within
two pixels of a neighbour, which reads as inconsistency rather than hierarchy.

`22px` was worth checking rather than assuming: every use is a stat figure
(`font-bold tabular-nums`) or a panel title, so 20px is the same role one step down. `15px`
was ordinary body-level headings across a dozen pages.

### Responsive ladders are exempt, and that is the whole design of the guard
`text-[28px] sm:text-[36px] md:text-[48px]` is **one heading at three widths**. The reader
never sees two of them at once, so it does not offend principle 2 at all — and flattening it
would either break the ladder or leave two breakpoints painting the same size. Principle 2 is
about sizes visible *together*.

So the guard enforces the scale on **base** sizes and allows a *named* list of intermediate
rungs only when they carry a responsive prefix: 36, 56, and the 112/120 of
`text-[88px] sm:text-[112px] lg:text-[120px]` — the single initial letter on a project page,
which is the clearest case for the exemption there is. They are listed rather than
blanket-allowing anything prefixed, or "add a `sm:`" becomes the way around the scale.

Checked in both directions. Injecting `text-[22px]` into `sales` makes the guard fail naming
that file and size; restoring it passes. Worth noting the first attempt at that check used
`sed '0,/re/s//repl/'`, which silently matched nothing on BSD sed and produced a false "still
passes" — the guard looked verified when nothing had been injected. Confirm the injection
landed before trusting the result.

Verified by rendering `/store` against the fixture and measuring computed `fontSize` on every
leaf text node: 8 distinct sizes, all on the scale (8, 9, 10, 11, 14, 16, 20, 24), two beat
cards present, layout intact. Plus `tsc`, `next build`, `vitest` (2092).

## 2026-09-26 - Storefront at scale: 72-beat browser load test (INFRA-01)

A real-browser scale suite, `e2e/storefront-scale.spec.ts` (`ENABLE_LOCAL_STORE=true npm run e2e:scale`), over a generated 72-beat fixture (`e2e/fixtures/generate-scale-db.mjs`): first load, genre / BPM-drag / free filters, full scroll, 5 plays, 390px viewport, and 50 concurrent `/api/store` calls. It is opt-in (`E2E_SCALE=1`), so `npm run e2e` and CI still run the 2-beat smoke fixture.

Measurement note: audio is served by a local server the spec starts, with real cache headers, and counted there. **Any `page.route` disables Chromium's HTTP cache for the whole page**, which first made every cache hit look like a re-download.

Three defects it found, fixed:

- **Wishlist identity churn → background preview storm.** `useWishlist()` returned a new `Set` every render. `/store`'s `filtered` memo depends on it, so it recomputed on every render, and `usePreviewPrefetch(filtered)` re-queued another 30 previews each time. Five plays downloaded 42 extra previews; the catalogue drained in the background. The Set and `has` are now memoised. Before 42 → after 0.
- **BPM / price sliders → one catalogue request per tick,** plus a duplicate catalogue fetch on every visit when the slider-init effect wrote the full range into the query key. The range now reaches the query through a 250ms debounce, and `lib/store/range-query.ts` omits bounds at the sentinel or the facets edge. Drag of 30 steps: before 30 requests → after 1. Per visit: before 2 → after 1.
- **Local-store `/api/store` omitted `tracks[].tags`,** so the client genre/mood pass emptied the grid on any genre filter. This was local/e2e only; the Supabase path already attached tags.

Concurrency, 50 requests against `next dev`: p50 673 → 391 ms, p95 981 → 645 ms, 0 errors both times.

Follow-up, same PR: **the range sliders no longer initialise from whatever range is known first.** `/store` copied `bpmRange` / `priceRange` into slider state as soon as tracks landed. If `/api/store/facets` had not arrived yet, that range came from the first 80 beats. On a larger catalogue it then became a real filter, sent as `bpmMin=71`, which hid beats outside the first page. For example, the fixture's only 70 BPM beat could not be found even by searching its name. The init effects are gone: sliders stay at their sentinels until moved and always resolve against the current range, and `resetFilters` returns them to the sentinels. The fixture is now 96 beats, more than one page. The regression test delays facets by 2.5s: before the fix it sent 2 narrowing requests, after it sends 0.

## 2026-09-26 - Public pages no longer call session-gated artwork endpoints

Buyers got a 401 from `/api/tags/colors`, and could also hit `/api/profile`, on the storefront. There were two causes:

- **`ArtworkThemeProvider` rendered no context while `theme` was null,** i.e. while a public page was loading its data. `useTagColors` and `useBrandArtwork` read "no context" as "dashboard" and fetched. A provider now always supplies context: null resolves to `EMPTY_ARTWORK_THEME`, the curated defaults a buyer got after the 401 anyway. This covers all nine public pages. No provider at all still means dashboard, which still fetches.
- **The store layout's `PlayerBar` and `CartDrawer` sat outside every page's provider.** They are now wrapped in `PublicArtworkThemeProvider`, which reads the public `/api/store/theme` once per store session.

Tests: `ArtworkThemeProvider.test.tsx` (jsdom) fails before the fix and passes after, and also checks that the dashboard path still fetches. The scale e2e now asserts zero calls to either endpoint, replacing the once-per-session allowance.

## 2026-09-27 - Project bundle + Now Playing: the ways out (STORE-08)

Three escape paths from a project bundle and its Now Playing waveform, each reproduced in a
browser before the fix (`e2e/project-bundle-escape.spec.ts` fails 3 of 5 on the old code):

- **No explicit way out of `/store/projects/[id]`.** It was the only store detail page without
  a "Back to store" link, so a buyer arriving from a shared link had nothing but the browser.
  `GlassPage` takes an optional `back` prop; only the bundle page passes it.
- **Browser Back left Now Playing covering the next page.** The overlay lives in the store
  layout's `PlayerBar`, which survives client navigation, and its state was a plain boolean.
  It now stores the pathname it was opened on (`lib/ui/route-bound-overlay.ts`) and forgets it
  when the route moves — deriving "closed" alone was not enough, Forward then reopened it.
- **Focus snapped back to Close several times a second.** `useDialogBehavior` depended on
  `onClose`, and callers pass an inline arrow; `PlayerBar` re-renders on every playback tick, so
  the effect tore down (focus → opener) and re-ran (focus → first control) continuously. A
  keyboard user could not reach the waveform scrubber. `onClose` is now read through a ref.
  This fixes the same latent bug in every other caller of the hook.

The e2e stubs `/api/store/projects/<id>` (the local fixture store has no projects) and serves a
generated WAV so playback actually ticks; headless Chromium needs the autoplay flag and
sometimes still lands on the player's "tap play" fallback, which the spec handles by pressing
the overlay's Play button.

**Follow-up, same PR: the "Tap play" prompt was the engine interrupting itself.** Instrumenting
`play()` / `load()` / `pause()` in the browser showed every rejection was `AbortError`, never
`NotAllowedError`. `SimpleAudioEngine` treated any rejection as a blocked autoplay: it showed
"Tap play to start this preview.", set `isPlaying` false, and the resulting `pause()` aborted
the retry as well. Two causes of the abort:

- `a.src !== instant` never matched a relative source, because `a.src` is always absolute. The
  store's own preview route (`/api/store/preview/[id]`) is relative, so every re-run of the
  source effect reloaded. That included React's dev double-invoke, and the reload aborted the
  `play()` that had just started.
- The background swap to a cached preview blob calls `load()` before sound starts. This is the
  production path for a returning buyer.

`lib/audio/play-rejection.ts` now classifies each rejection: `AbortError` is ignored because the
newer request owns the outcome, `NotAllowedError` is a real block and still asks for a tap, and
anything else stops the spinner and leaves reporting to the element's `error` event. `holdsSource`
compares against the `src` attribute. The e2e drops both workarounds (the autoplay flag and the
Play-button press) and gains "one tap on Preview plays, with no Tap play prompt", which fails on
the old engine.
## 2026-09-27 - Newly listed beats missing from /store page one (STORE-03)

A beat uploaded and listed after the producer had reordered the storefront did not show on `/store`. The write path was fine: `/api/upload/complete` inserts the row under the producer's `user_id`, the Store Editor toggle PATCHes `store_listed: true` through `TrackPatchBodySchema` / `updateOwned`, and `/api/store` filters `store_listed = true` scoped to the resolved owner.

The read path's page selection was the first incorrect point. For the default "Newest first" sort, the Supabase branch ordered by `store_sort_order ASC NULLS LAST` and only then by `created_at`. Reordering (Store Editor drag or arrows, or the library's store reorder) writes a sort order to every listed beat. A later upload has `NULL`, so SQL put it after all of them, and on a catalogue over one 80-beat page it was never on page one. The browser then re-sorts each page by `created_at` (`lib/store/filters.ts`), so the manual order never decided what buyers saw within a page. It only decided which beats made the page. The local-store branch never had the rule, which is why the local-store scale tests could not see it.

Fix: `lib/store/newest.ts` holds one rule (`created_at DESC, id ASC`) as both a comparator and PostgREST order columns, used by the Supabase branch (both select variants), the local branch and the browser. The `id` key makes paging total. `src/app/api/store/newly-listed.test.ts` drives the Supabase branch through an in-memory PostgREST fake, with 100 reordered beats plus one fresh upload. It fails before the fix (the fresh beat is absent from page one) and passes after. It also asserts each listed beat appears exactly once across pages, with drafts and other owners excluded.

Not changed: `/api/store` still sends `s-maxage=300, stale-while-revalidate=86400`, so on production a newly listed beat can take up to ~5 minutes, plus one stale response, to reach CDN-cached visitors.

### Follow-up, same PR: the producer's order now reaches /store, and mobile list titles are back

- **Featured sort (new default).** The Store Editor's drag / arrow order wrote `store_sort_order`, but nothing on `/store` honoured it: the server picked pages by it and the browser re-sorted them by date. `lib/store/newest.ts#compareFeatured` / `FEATURED_ORDER_COLUMNS` is now the storefront default (`sort` omitted from the URL). It is shared by SQL, the local store, the browser and the Store Editor's listed rows, so the editor shows exactly what buyers see. Beats with no position come **first**, newest first, so a new listing is never pushed off page one (STORE-03); dragging it in the editor places it. "Newest first" remains a sort option. The pre-033 fallback query has no position column and orders by newest instead.
- **Mobile list rows** were fixed on `main` by #12 while this PR was open (price buttons drop to a second row, both kept). This PR's narrower version, which hid Exclusive on phones, was dropped in the merge in favour of #12, along with its duplicate e2e case.

## 2026-09-27 - Bundle previews: tracks in a featured bundle are previewable

Found by trying the merged STORE-08 build on production. One-tap playback worked on a listed beat
with a preview file. But almost every Preview on a project bundle was silent: **125 of the 131
tracks across the 4 featured bundles returned 404** from `/api/store/preview/[id]`, and the player
reported `NotSupportedError` because it was handed a JSON body. Two defects compounded:

- **The preview and peaks routes served only `store_listed = true`.** A featured bundle is public
  (`/store/projects/[id]` lists its tracks and offers Preview), but its tracks are usually not
  listed on their own. The access rule, in `lib/store/public-preview-access.ts`, is now: listed, OR
  in a featured bundle that the track's owner also owns. Either way the owner must be the producer.
  The owner match matters because `project_tracks` is a plain junction, and a bundle must not
  publish someone else's track just by linking it.
- **The bundle route never selected `preview_url`,** so `redactPublicTrackMedia` could not hand
  out the public preview derivative and every bundle track went through the proxy. The `/store`
  catalogue already selected it.

What is streamed does not change: the preview derivative, or a non-private `audio_url`, never an
`r2://` master (`publicPreviewSource`, tested). Listed tracks short-circuit before the two extra
queries, and responses keep their CDN cache headers.

The route tests needed their mock to honour `.eq()` the way PostgREST does. The first version
ignored the old route's in-query `store_listed` filter, so the tests failed the wrong way round
against the old code. With the fix, on the old routes exactly the two "bundle track is served"
tests fail, and every refusal passes on both. `peaks/[id]/route.test.ts` is updated for the new
gate shape (single `.eq`, plus the producer lookup).

Not code: three listed tracks (ALIENS, BE alright, PUSH IT YN) have no generated preview
derivative and a private master, so they still 404 by design until previews are generated.
## 2026-09-27 - Listed beats with no preview clip (404 on /store play)

Found in production: 3 of 6 listed beats (the 3 newest) had `preview_url = NULL` and a private `r2://` master, so `/api/store/preview/[id]` 404'd. They appeared in the catalogue but played nothing.

Causes, all in code:
- **ffmpeg was never traced into the upload routes.** `outputFileTracingIncludes` covered `analyze` and `backfill-previews` only. Upload processing runs inside `/api/upload/complete`, `/api/upload` and `/api/cron/process-uploads`, so on Vercel it had no binary.
- **Upload processing had no fallback.** `uploadPublicPreview` returned null without ffmpeg, while analyze and the backfill byte-truncate mp3/wav. It also never set `preview_status`.
- **With ffmpeg, `uploadPublicPreview` published the WHOLE track** as the "preview" (a full-length 96k transcode), not the 75 s clip the other paths make.
- **The nightly backfill's failures were invisible:** per-track reasons went to Vercel logs only. The GitHub 15-minute workflow was also inert (repo secrets `CRON_SECRET` / `APP_URL` unset).

Fix: `lib/audio/preview-clip.ts` is the single rule (75 s ffmpeg MP3, else byte-truncated mp3/wav, else null), used by `uploadPublicPreview` and therefore every upload path, and by the backfill. `lib/audio/preview-backfill.ts` is the cron's loop, now shared. `POST /api/tracks/previews/backfill` (producer-only, ffmpeg traced) runs it on the producer's listed beats and returns per-beat reasons. The Store Editor shows "won't play (no preview)" in Needs attention (`isUnplayableOnStore`, counted in `/api/tracks/store-summary`) and has a "Generate missing previews" button under Previews & waveforms. `frequent-crons.yml` is unchanged; it skips every run until the `CRON_SECRET` / `APP_URL` repo secrets exist.

## 2026-09-27 - ffmpeg on Vercel: locate it robustly, and say why when it fails

After PR #17 every listed beat played, but the three repaired clips were 20–29 MB byte-truncated WAVs. The ~1 MB MP3 path had not run, which means ffmpeg failed in production, and nothing recorded why: `checkFfmpeg` discarded stderr and swallowed spawn errors.

Candidate causes, all addressed in `lib/audio/ffmpeg-locate.ts` (pure, tested):
- the only binary path was `./node_modules/...`, **relative to the working directory**, which a serverless function does not promise is the project root. Candidates are now absolute: `FFMPEG_BIN`, `<cwd>/node_modules/ffmpeg-static/ffmpeg`, `/var/task/node_modules/ffmpeg-static/ffmpeg`, then `ffmpeg` on PATH;
- a binary that exists but lost its execute bit in packaging (`EACCES`/`EPERM`) is copied to `/tmp` and chmod 755'd, which is the standard serverless workaround;
- every attempt's error, including stderr on a non-zero exit, is kept and returned by `ffmpegStatus()`.

Verified against the real binary: with cwd `/tmp` and a mode-644 copy it fell through to the `/tmp` copy and produced a real MP3. The reason is now visible to the producer in `/api/audio/diagnostics` (`ffmpeg`) and in the Store Editor's "Generate missing previews" result. When ffmpeg runs, that button also re-makes listed beats' WAV preview clips as MP3.

## 2026-09-27 - Preview backfill reaches bundle tracks; failures stop starving the queue

After bundle previews were fixed (the stream route now serves featured-bundle tracks), 67 bundle
tracks still 404'd on production. They have no preview clip, only a private master. Two causes:

- **The backfill only looked at listed tracks.** The nightly cron's default scope and the Store
  Editor's "Generate missing previews" button both filtered on `store_listed = true`. Both now also
  take tracks in a featured bundle (`bundlePreviewCandidates` in
  `lib/store/public-preview-access.ts`). The owner rule is the one the stream route applies: the
  bundle's owner must own the track and be the producer. `scope=all` is unchanged.
- **A failed clip was re-picked first, forever.** `runPreviewBackfill` never recorded a failure,
  and `pickPreviewBatch` sorts oldest first, so the same unfixable masters led every batch. A
  small batch (the drain's, or eight a night) never reached the tracks behind them. A clip that
  can't be made is now marked `preview_status = 'failed'` and ranked last. It is still retried
  once nothing else is waiting. Every consumer tests `!== 'ready'`, so `failed` still means
  "needs a preview" everywhere, and no migration is needed because the column is free text.

`.github/workflows/drain-previews.yml` is a manual job. It calls the cron two tracks at a time
(ffmpeg takes about 5-20 s per track against a 60 s route limit) until a call processes nothing.
**It needs the `CRON_SECRET` and `APP_URL` repo secrets, which are not set.** `frequent-crons` has
logged "secret not set; skipping" on every run, so the time-sensitive crons have never run from
GitHub either.

## 2026-09-27 - Player: mute is its own flag, not a volume of zero (LIB-03)

Mute was encoded as `volume === 0` in `usePlayer`, with the pre-mute level in a `useRef` inside
`PlayerBar` that the keyboard `m` shortcut shared. Mute and volume were one value: muting wiped
the level and dropped the slider to zero, and since only `volume` was persisted, a reload while
muted lost the level and unmute came back at the 0.8 default.

`usePlayer` now holds `muted` beside `volume` (both persisted, `toggleMute` / `setMuted`), and
the rules are pure in `lib/audio/player-volume.ts`: muting keeps the level; raising the level
while muted unmutes; unmuting a zero level restores the default; engines output
`outputVolume({ volume, muted }, duck, norm)`. `SimpleAudioEngine`, `WavePlayer` (WaveSurfer and
its `<audio>` fallback) and `VoiceTagPlayer` read it, so the voice tag is silenced by mute too.
Persist version 1 migrates a v0 `volume: 0` to muted at 0.8. No playback field
(`isPlaying`, `currentTrack`, `progress`) is read or written by any volume/mute action.

## 2026-09-28 - Library ⋯ menus open Lyrics Studio (LIB-01)

None of the Library ⋯ menus reached the lyrics editor. The only way in was the details drawer's card, which links to `/library/[id]#lyrics`, and that landed at the top of the page. The track page fetches on the client and shows a spinner first, so `#lyrics` did not exist when the router looked for it.

- `lib/library/lyrics-link.ts` holds the one href (`lyricsStudioHref`) and `focusLyricsSection`. The track page calls it once per track after the section mounts. It scrolls the section into view and moves focus there, so keyboard users land in the editor as well.
- List (`TrackCard`) and grid (`TrackGridCard`) menus gain **Lyrics Studio** (`L`) after View details, shown only when the caller passes `onOpenLyrics`. Only the library passes it; project and playlist rows are unchanged.
- Portfolio had no ⋯ menu. `MusicPortfolio` takes an optional `trackMenuSections`, which the storefront never passes. The library supplies Lyrics Studio + Share, because the details drawer is not mounted in that mode.
- Grid's hover-only trigger now also shows on `focus-within`. Before, Tab landed on an invisible button.
- The label is "Lyrics Studio", not "Open in Lyrics Studio". The longer label truncated in the 200–224px menus, since Akira Expanded is very wide.

Tests: `lib/library/lyrics-link.test.ts`, `components/tracks/track-menu-lyrics.test.tsx`. Six of them fail against the old components.

## 2026-09-28 - Library ⋯ menus also send a track to the studio

This follows LIB-01. `/studio?track=<id>` already preselected a track, and the drawer's "Send to studio" and the track page's Studio button both linked to it. No ⋯ menu did.

- `lib/library/studio-link.ts#studioHref` is now the one builder. The drawer and the track page use it instead of their hand-built template strings, and it encodes the id.
- List, grid and portfolio menus gain **Send to studio** (`S`) right after Lyrics Studio. Like lyrics, it only shows when the caller passes `onOpenStudio`, and only the Library page does.
- The list and grid row menus are now 248px wide (list was 224, grid 200). In Akira Expanded, 200px cut off "Send to studio", and 224px cut off "Delete from library" by 8px and "Remove from project" (project/playlist rows) by 19px. Measured in Chromium: nothing in any row menu is cut off at 1440px or 390px.

## 2026-09-28 - Library hero cover escaped its tile

The `/library` hero's cover tile had `overflow-hidden` but no positioning. Its cover is a next/image
`fill` (absolute, inset 0), which resolves against the nearest positioned ancestor and is not clipped
by a static parent's overflow, so any R2 or same-origin cover escaped the 100/132px tile and covered
the whole hero row, title and buttons included. Every other `ArtworkFallback`/`CoverImage` caller
already had a `relative` parent; this one did not. Fix: `relative` on the tile.

Covers next/image can't optimise (pasted URLs on other hosts, blob:/data:) go through `CoverImage`'s
plain `<img>`, which had no size, so `object-cover` had nothing to act on: a portrait cover showed
its top-left corner, a landscape one left the tile half empty. It is now `block h-full w-full`, in
flow rather than absolute so a parent without `relative` still contains it. The hero backdrop's
`url()` is quoted, and the tile passes a real `sizes` hint.

`e2e/library-hero-cover.spec.ts` checks square / portrait / landscape / missing covers on both
image branches at 1440 / 820 / 390px (image box equals tile, `object-fit: cover`, centred, title not
painted over). `/library` is auth-gated when Supabase env is set, so it skips in CI; run it against
local-store dev with no Supabase env. `CoverImage.test.tsx` pins the plain-img classes in CI.

## 2026-09-28 - Project and playlist covers: same containment rule

The "Recently opened" chips on `/projects` and `/playlists` had the Library hero's bug: a
`w-8 h-8 overflow-hidden` wrapper with no positioning, so the next/image `fill` cover escaped the
32px chip and covered the whole page. Both are `relative` now. The grid cards (`MediaCard`), folder
cards and the detail-page covers (`CoverEditor`) were already positioned; the detail covers still
showed only the top of a portrait cover (or left half the box empty for a landscape one) when the
cover skipped the optimizer, which the `CoverImage` fill fix above resolves.

`e2e/collection-covers.spec.ts` covers the grid card, the chip and the detail cover for both kinds,
square / portrait / landscape / missing, both image branches, at 1440 / 820 / 390px (84 tests).
With the fixes reverted, 16 of the 28 desktop cases fail.

The cover specs no longer skip in CI. `e2e/fixtures/stub-supabase.ts` listens on the stub URL the
e2e job already configures (`127.0.0.1:54321`) and answers `/auth/v1/user` plus the
`creator_profiles` producer check, and the specs set the matching `sb-127-auth-token` cookie, so the
proxy lets the dashboard render. Data still comes from per-test `/api/*` stubs.

## 2026-09-28 - Three more escaped covers: share cart, share modal, collapsed player

Same missing-`relative` bug in three more cover boxes: the share-link cart drawer's line item
(`components/share/CartDrawer`; the storefront's `components/store/CartDrawer` was already fine), the
cover in `ContentShareModal`, and the collapsed player pill in `PlayerBar`. Each now has `relative`.
Production evidence for the chip version of this bug: `/projects` rendered a huge blurred grey panel,
which was a 32px cover image stretched across the page.

`e2e/shared-covers.spec.ts` (63 tests) covers all three at 1440 / 820 / 390px. With `relative` removed,
every next/image case fails; the plain-img cases still pass, because the in-flow `<img>` from the
CoverImage fix cannot escape. The shared assertions moved to `e2e/fixtures/cover-assert.ts`. They take
both rects in one frame after the box stops moving, because a drawer that is still sliding in moved
~28px between two separate `boundingBox()` reads.

Checked and left alone: `store/[id]/share` passes `src={null}`, so it never renders an image, and
`PlayerBar`'s Now Playing backdrop sits in an `absolute inset-0` parent on purpose.

## 2026-09-28 - Profile saves no longer fail after picking a photo (PROFILE-01)

Clicking the photo on `/profile` read the file with `FileReader.readAsDataURL` and put the `data:` URL into `hero_image_url`. `CreatorProfilePatchSchema` caps that column at 2000 characters, so `POST /api/profile` answered 400 `hero_image_url: Too big…` and nothing was written. That included the bio, prices and socials in the same save. A reload then showed the old values.

- The photo now goes through the existing `/api/upload/image` path (`uploadImageFile`), and only its URL goes into the form. Replacing an unsaved upload discards the previous object. Save is disabled while an upload is in flight. The tile is now a real `<button>`, so it is keyboard-reachable.
- `lib/profile/save-body.ts` builds the request body. It also refuses to send inline image data, such as a pasted `data:` URL, with a message saying to upload instead. The server would otherwise reject the entire profile over that one field.
- The contract, route, write path and RLS are unchanged. Ownership still comes from the session in `updateCreatorProfile`, never from the body.

Tests: `lib/profile/save-body.test.ts`, `app/api/profile/route.test.ts`.

## 2026-09-28 - Order history and buyer account on one identity (BUYER-03)

A guest checkout is stored under the lowercased email: the Stripe webhook normalises `buyer_email` once before writing `license_purchases` / `project_access_links`, and mig 110 repaired older rows. The 24h account link signs a lowercased email too. The persistent account did not follow that rule. `/api/store/account/me` and the `session=1` branch of `/api/store/me` read `auth.users.email` and used it as-is, so an account whose stored email had any capitals (an OAuth provider's casing, a user created by an admin) found none of its own orders and started a second favourites/history/playlist library beside the one the token link showed.

- `lib/store/buyer-purchases.ts` is now the one place for both steps. `sessionBuyerEmail` returns the normalised session email, and `loadBuyerPurchases` normalises again and runs the purchase query. The token route and the session route were copy-pasted copies of that query; both now call the helper, so they cannot drift apart.
- A failed purchase query now returns a 500 (generic `publicError`). Before, both routes ignored `.error`, so a DB failure showed a paying buyer "No purchases yet".
- `/store/orders` needs no change. It is already a sign-in funnel into `/store/account/me`.

`src/app/api/store/account/account-routes.test.ts` (9 tests) runs against a fake DB that really filters on `eq`. It covers casing, session and token returning identical payloads, cross-buyer isolation, 401 with no session and 400 on a bad token (both with no DB read), 500 on a query failure, and library reads keyed on the canonical email. 5 of the 9 fail with the source changes reverted.

## 2026-09-28 - Login redirect keeps a deep link's query

When a signed-out visitor hit a protected page, `src/proxy.ts` set `next` to the pathname alone and left the original query on `/login`. So `/studio?track=<id>` became `/login?track=<id>&next=/studio`, and signing in opened an empty studio. Any other deep link with a query (library sort/filter) lost it the same way.

`next` is now `pathname + search`, and the login URL keeps no other params. Nothing downstream needed changing. The password path does `window.location.assign(next)`, OAuth URL-encodes `next` into the callback, and both keep their existing same-origin-path check, which a path with a query still passes. Tests in `src/proxy.test.ts` cover this; two of them fail on the old code.

## 2026-09-28 — BUYER-02: buyer favourites / history / playlists persist correctly

Root cause (first incorrect layer: the client→API favourite contract). `useWishlist.toggle` mirrored a heart with `toggle_favorite`, which flips whatever row the server holds, and nothing ever read `buyer_favorites` back into the wishlist. On any device whose local wishlist had not seen a heart (second device, cleared browser, after sign-out/in) the beat showed empty; tapping it to save it deleted the account's favourite. Reproduced against the old route: an existing row + `toggle_favorite` → `{ favorited: false }` and a `buyer_favorites` delete.

Also on the same path: `/store` grid/list plays were logged twice (`trackStoreEvent('preview_play')` already calls `logPlay`, and `handlePlay` called it again); a legacy delivery token outranked the signed-in session, so hearts/plays went to the token's email; writes accepted any track uuid, and GET then returned that track's title/cover/key — an unlisted beat's metadata for anyone with its id; session/token emails were not run through `normalizeEmail`.

Fix: `set_favorite` (idempotent, explicit state) + `reconcileFavorites` merge on the next /store navigation per identity (guest hearts pushed up, never dropped); session outranks token; sign-out clears identity and the local wishlist; `store_listed` gate on every write that adds a track (removals are never gated); duplicate `logPlay` removed. No schema change. Tests: route (listing gate, set semantics, session email canonicalisation, GET scoping), buyer-session (precedence, set body, null-vs-empty favourites), wishlist account-sync regression, pure `favorites-sync`.

Follow-up, same PR: `/api/store/me` GET now filters the track join to listed-or-purchased (`visibleBuyerLibraryTracks` + `license_purchases.track_ids` for this email), so rows written before the write gate can't read an unlisted beat's metadata; they render as "Beat unavailable". `add_to_playlist` / `remove_from_playlist` had no caller: `/store/[id]` gets an `AddToPlaylistMenu` (ActionMenu; checked rows remove, "New playlist with this beat" names it after the beat), and `/store/account/me` lists each playlist's beats with a remove button. Playlist delete on `/me` uses `confirmToast` instead of native `confirm()`.

Second follow-up: bundle buyers — GET also counts `project_tracks` of every `project_access_links` project for this email as purchased (same set bundle delivery hands out), so an unlisted beat from a bought bundle no longer shows "Beat unavailable". Playlist order — remove renumbers the remaining rows to 0…n-1 (`compactPlaylistPositions`, only changed rows written) and add appends at max + 1 rather than the row count, which collided with an occupied slot whenever an older list already had a gap.

## 2026-09-28 - Sections cards get Lyrics Studio and Send to studio

The Library's Sections (browse) rows were the last track surface with no ⋯ menu. `MiniTrackCard` was a private function inside `app/(dashboard)/library/page.tsx`, so it could not be tested. It moved unchanged to `components/library/MiniTrackCard.tsx`. The only addition is an `ActionMenu` with **Lyrics Studio** (`L`) and **Send to studio** (`S`), wired from the page's existing `handleOpenLyrics` / `handleOpenStudio` through `HomeRow`.

- The trigger sits at `z-10`, above the cover-sized play button. Its wrapper stops the click, so choosing an item neither plays the track nor opens the details drawer.
- It is revealed on hover like the grid card, and also on `focus-within` and on `@media (hover: none)`. On a touch tablet there is no hover to reveal it. Phones never show Sections, which is forced to "All" below the mobile breakpoint.
- Tests: `components/library/MiniTrackCard.test.tsx`.

## 2026-09-28 - Expiry semantics per flow: buyer account, legacy link, orders, project access, shares (BUYER-06)

Traced every expiry that touches a buyer or a share recipient before changing any of them. Each lifetime was already set per flow. Two places reported or applied one flow's clock to another.

| Flow | Lifetime | Where | Changed? |
|---|---|---|---|
| Persistent buyer account (`/store/account/me`) | Supabase session, refreshed in `src/proxy.ts`; `@supabase/ssr` cookies keep their defaults | auth | client precedence fixed |
| Legacy account link (`/store/account/[token]`) | 24h HMAC (`lib/buyer-tokens.ts`) | stateless | no |
| Order lookup recovery (`/api/store/orders`) | same 24h token, bound to the email | stateless | no |
| Project bundle access (`project_access_links.expires_at`) | NULL = permanent; set to now() only by refund/dispute (mig 117) | webhook | no |
| Track-license delivery (`/store/download?session_id`) | permanent; R2 signed URL minted per click (1h) | `license_purchases.status` | no |
| Share links (`share_links.expires_at`) | producer-chosen N days, or never (contract caps 365 / 3650) | producer | email copy fixed |

- **Stale legacy token shadowed the persistent account.** `lib/buyer-session.ts#dispatch` sent the localStorage token whenever one existed and used the session only as a fallback. The 24h delivery link stores that token, so after it expired a signed-in buyer's next favourite or play went out with the dead token and was dropped. BUYER-02 (#27) landed the same fix, `buyerIdentityQuery` (session first), while this PR was open. The merge keeps that implementation, plus this PR's two tests: the session wins over a stale token, and a rejected session clears only its own marker.
- **Follow-up emails claimed every link expired in 30 days.** `NudgeModal` re-sends an existing share without `expiresDays`, and `/api/email` fell back to `30`. So a never-expiring link, one with two days left and one already dead were all described as "Link expires in 30 days". The route now reads `expires_at` / `revoked_at` / `allow_downloads` from the share row. The lookup is owner-filtered on the service client after `requireProducer`. The template prints the absolute date (`shareExpiryText`, UTC). The route refuses with 409 to email a revoked or expired link and returns 404 for a token the producer does not own. The request's `expiresDays` is used only in local-store dev mode.

Tests: `app/api/email/expiry.test.ts` (6, all fail on the old route), `lib/email/beat-send-template.test.ts`, and 2 new cases in `lib/buyer-session.test.ts`.

### BUYER-06 follow-ups (same PR)

These three were found during the trace and fixed after the user asked for them:

- **Refunded or revoked purchases linked to a 403.** `lib/store/buyer-purchases.ts` now sets `access_revoked` using the rules the download routes enforce: `license_purchases.download_unlocked` and `isProjectAccessActive`. Revoked rows stay in the account history but have no `download_url`, and both account pages show "Access revoked".
- **Nudging a project send built a `/share/` URL.** Project sends store a `project_shares` token. `lib/share/email-share.ts` resolves the token in either table, with ownership checked through `share_links.user_id` or through the project's `user_id`. It returns the right page (`/projects/share/<token>`), the email kind, the expiry and the downloads flag.
- **Follow ignored the signed-in session.** `/api/store/follow` now resolves identity from the session first (canonical email via `sessionBuyerEmail`), then the legacy token, then a body email.

Tests: 2 cases in `account-routes.test.ts`, 3 project-share cases in `app/api/email/expiry.test.ts`, and a new `app/api/store/follow/route.test.ts` (5). Each new behaviour fails on the previous code.

### BUYER-06 follow-ups, round 2 (same PR)

- **Order recovery exposed revoked bundle tokens.** `/api/store/orders` now returns `token: null, access_revoked: true` for a refunded or disputed bundle. `/api/store/orders/resend` answers 410 instead of re-emailing that link. Both use `isProjectAccessActive`.
- **Follow accepted any typed email as identity.** Anyone could subscribe a stranger to drop announcements (`cron/announce-drops` emails every follower), or unfollow them. The body `email` is no longer an identity. A follow now needs the buyer's session or a valid link token; without either the route returns `needsSignIn`. No client ever sent an email.

Tests: `orders/route.test.ts` (+1), new `orders/resend/route.test.ts` (2), and `follow/route.test.ts` (+3 abuse cases). Each fails on the previous code.

## 2026-09-28 - Filename parser never silently guesses (AUDIO-04)

`parseTitleMetadata` stopped at the first match for BPM and key. `beat 90 140.wav` became 90 BPM, `beat Am Fm.wav` became A minor, `Cold 140bpm 70bpm.wav` became 140. Two-letter words were read as keys: `BB gun` became B♭, `AB test` A♭, `db mix` D♭. `A Major Problem` became A major. `mergeFeatures` treats the filename as the highest-precedence source, so each of these was written to `tracks` above Essentia and the server detector, and it was also cut out of the title.

- The parser now collects every candidate before it applies anything. `fields.bpm` / `fields.key` hold `{ value, source: 'filename', confidence, status, candidates, reason }`. A field whose candidates disagree, or whose only reading could be a word, is `needs_confirmation`. Its top-level value stays null, so the detector's reading stands in all three upload paths (`/api/upload`, `/api/upload/complete`, `lib/upload/processing`) without touching them. Its text also stays in the title. Readings that agree still apply: `F minor Fm`, enharmonic `Gb`/`F#m`, `140 140`.
- Confidence: a marked tempo or key is `high`, a bare tempo is `medium`, and an unconfirmed field is `low`.
- The uploads tray shows a flag for an unconfirmed field, e.g. "BPM 90 or 140? — not read from the filename; set it in the track details" (`describeUncertainTitleMetadata`).
- No schema, route, contract or RLS change. `mergeFeatures` is unchanged.

Tests: `lib/upload/title-metadata.test.ts` (+20: clear / empty / conflicting / word-collision / context), `lib/audio/merge.test.ts` (new: an uncertain filename does not outrank the detector), `components/upload/UploadsTray.test.tsx` (+3). With the old parser, 23 of them fail.

## 2026-09-28 - Essentia actually runs; filename vs analyser disagreements surfaced (AUDIO-04, part 2)

Follow-up to the entry above. `describeUncertainTitleMetadata` from that entry is gone, superseded by `lib/upload/filename-check.ts`.

**Essentia had never run client-side.** In essentia.js 0.1.3, `EssentiaWASM` is the instantiated WASM module, and the algorithms live on `new Essentia(EssentiaWASM)`. The worker `importScripts`-ed the core file from jsDelivr (not in the CSP) and looked for a global it never defines. The main-thread fallback looked for `EssentiaWASM.EssentiaWASM` and called `RhythmExtractor2013` on the raw module. Both threw, the errors were swallowed, and every upload sent duration only, so BPM/key always came from the server heuristics. `essentia.d.ts` declared the wrong shape, so tsc never objected. Separately, the extractors assume 44.1 kHz. A browser decodes at the device rate, and at 48 kHz a 140 BPM F-minor beat reads 128.6 BPM C major (reproduced in Node and in Chromium).

- `lib/audio/essentia-extract.ts` is the one extraction (middle 60 s, bounds, null over a guess). It also returns Essentia's confidence: `bpmConfidence` 0–5.32 and `keyStrength` 0–1.
- `analyze.client.ts` decodes through `OfflineAudioContext(…, 44100)` and downmixes all channels, not just channel 0. It runs Essentia in `essentia.worker.js`, falling back to the main thread. Loudness is left to the server: an excerpt cannot give integrated loudness.
- The worker is classic JS. Turbopack copied a `new URL('./essentia.worker.ts')` target to `static/media` verbatim instead of bundling it (tried with and without `{ type: 'module' }`). The two official UMD builds are emitted the same way and loaded same-origin.
- Verified in Chromium (Playwright, `next start`, under the enforced /store CSP): the worker returns 140 BPM, F minor, strength 0.77 in ~1.7 s off the main thread. A 48 kHz WAV decoded at 44.1 kHz reads 140 / F minor; the same audio passed raw at 48 kHz reads 128.7 / C major. No CSP violations.

**Client analysis is validated.** `/api/upload`, `/api/upload/complete` and `/api/tracks/[id]/analyze` all cast the browser's payload to a type and wrote it. `lib/contracts/client-analysis.ts` validates each field and drops a bad one (logged), so the server fills it and the upload never fails over it. A key without a scale is dropped.

**Filename vs analyser.** The filename still wins, but a disagreement is no longer silent. `lib/audio/metadata-agreement.ts` classifies each field as agree / tempo_multiple / relative_key / conflict. `lib/upload/filename-check.ts` turns that into tray rows with one-click PATCHes (`components/upload/FilenameChecks.tsx`). For an ambiguous name, the candidate the analyser backs is marked. `lib/upload/processing.ts` writes bpm and key/scale compare-and-set, so the background pass keeps anything the producer set after upload. Server-side conflicts are logged.

**Parser.** `Bb 140` now reads a key: the digit check measured from the end of a match that had swallowed the space. A `♭`/`♯` at the end of a name now reads, using an alphanumeric lookahead instead of `\b`. Capital-note lower-case-b (`Bb`, `Eb`) counts as notation; `BB`/`AB`/`db`/`bb` are still flagged. `F#m7` is no longer read as F#.

**basic-pitch: evaluated, not added.** v1.0.1, Apache-2.0, last published 2025-08. It pins `@tensorflow/tfjs` ^3 (266 MB installed); the model is 904 KB. On the F-minor triad it transcribed F / A♭ / C correctly, plus an F2 artefact, in 19.2 s for 10 s of audio (tfjs CPU backend in Node). It emits notes, not tempo or key, so it adds nothing to BPM/key that Essentia's `KeyExtractor` does not already do, at a large cost. It fits an audio-to-MIDI feature, which the app does not have.

**Licence:** essentia.js is AGPL-3.0 and ships to browsers. That was already true before this change. It is flagged here, not resolved.

Tests (new): `essentia-extract.test.ts` (real package), `essentia-worker.test.ts` (real worker file vs. shared extractor), `metadata-agreement.test.ts`, `filename-check.test.ts`, `client-analysis.test.ts`. Also `compareAndSet` in `processing.test.ts`, an invalid-features case in the analyze route test, 5 tray tests, and parser tests for the missed readings. Out of scope: `lib/audio/chords.client.ts` has the same broken CDN loader.

## 2026-09-28 - Project and playlist track menus: Lyrics Studio and Send to studio

`TrackCard` has had both items since LIB-01, but they show only when the caller passes `onOpenLyrics` / `onOpenStudio`, and only the Library did. The project page (through `ProjectTrackList`, which forwards them as optional props because the parent owns every row action) and the playlist page now pass both, built with the same `lyricsStudioHref` / `studioHref` helpers.

- `components/projects/ProjectTrackList.test.tsx` pins the forwarding. One case fails on the old component.
- `e2e/track-menu-destinations.spec.ts` drives the real `/projects/[id]` and `/playlists/[id]` pages through the stub-Supabase sign-in. For each page it chooses both items and checks the destination. Lyrics Studio is followed to the track page, which must focus `#lyrics` in the viewport, so it covers the LIB-01 hash fix end to end. With the page wiring reverted, all 4 cases fail.
- Measured on the real pages at 1440px and 390px: no menu label is cut off, and the menu stays in the viewport.

## 2026-09-29 - Chord detection loader fixed (AUDIO-04 follow-up)

`lib/audio/chords.client.ts` carried its own inline worker with the same broken loader BPM/key had before AUDIO-04. It `importScripts`-ed essentia.js from jsDelivr, which is not in the CSP, looked for an `EssentiaWASM` global that file never defines, and called it as a factory. Every detection threw inside the worker and resolved `[]`. Two more bugs sat behind the loader:

- **Sample rate.** The audio was decoded at the device rate (usually 48 kHz) and that rate was passed to `SpectralPeaks`, while `HPCP` defaults to 44.1 kHz, so the two disagreed about every bin. Decoding now goes through the shared `decodeMono44k` (`OfflineAudioContext` at 44.1 kHz, all channels downmixed).
- **`FrameGenerator` drops silent frames.** Measured with the real package: 7 s of audio with a 3 s break gives 90 frames instead of 149. Chord times come from the frame index, so every chord after a break was stamped early by the length of the break. An all-silent signal gave zero frames and threw. `chord-extract.ts#frameOffsets` now frames in JS.

What changed:
- The algorithm (4096/2048 frames, HPCP, 1 s buckets, 24 triad templates, 0.45 floor) moved to `lib/audio/chord-extract.ts`. It is unchanged except that a silent bucket is now `N` instead of being skipped. Skipping it made the chord before a break read as ringing through the silence.
- `essentia.worker.js` gained a `chords` task (default is still `features`). `essentia-worker-client.ts` holds the one worker, the same-origin URLs and the decode, and `analyze.client.ts` now uses it too.

Verified with the real package: I–vi–IV–V in C reads `C, Am, F, G`, which also confirms the HPCP A-rooted bin rotation. A 3-minute track takes ~3.3 s in Node.

Verified in Chromium (`next start`, enforced /store CSP): a 48 kHz WAV of C / 3 s silence / Am, decoded at 44.1 kHz and run through the built worker, returns `C@0, N@3.02, Am@5.02` in 550 ms. There were no CSP violations. The features task still works on the same worker.

Tests: `chord-extract.test.ts` covers the real package: progression, timing, silent break, silence, a clip shorter than one frame, classification and segmentation. The worker drift test now covers the chords task, and it fails when the worker's copy reverts to skipping silent buckets.

**Not wired:** no UI calls `detectChordsFromUrl`, before or after this change. The analyze route accepts a `chords` payload and nothing renders `tracks.chords`.

## 2026-09-29 - CRM audit fixes (Artist Relationship Workspace, phase 0)

The three bugs the Artist Relationship Workspace plan found in its audit. No migrations, no RLS change.

**A project sent outside a campaign wrote no `beat_sends` row.** `SendBeatModal`'s project mode created a `project_shares` row and called the invite route. Only when a campaign was attached did it also call `/api/campaigns/[id]/targets`, which is the only place that wrote `beat_sends`. A direct send therefore never reached the contact's timeline (`lib/contacts/activity.ts` derives sends from `beat_sends`) or the nudge queue, and the Resend webhook, which matches on `beat_sends.email_resend_id`, had nothing to stamp the open or click on.
- `lib/crm/project-send.ts#buildProjectSendRow` is the one row builder. The campaign path now uses it too.
- The invite route takes an optional `contact_id` (Zod: `ProjectShareInviteBodySchema`). With it, after the email is sent, the route checks the contact belongs to the caller, reads the project's tracks in order, inserts the row and returns `beatSendId`. It is best-effort: the email has already gone, so a failure is logged and the invite still reports success.
- The modal passes `contact_id` only when no campaign is attached, so a campaign send is not recorded twice. `ContentShareModal` re-sends invites without it, unchanged.

**Share-page comments notified nobody.** `/api/projects/share/[token]/comments` saved the comment and returned. It now writes a `share_comment` notification to the share's owner (`projectShareOwnerId`), built by `lib/notifications/share-comment.ts`. The title names the author and project. The body names the track, the pinned region (`0:42–0:58`) and a 140-char excerpt. The track title is looked up only among the owner's tracks, because the id comes from the guest. The row never carries the share token. It reaches the bell, its realtime subscription and desktop alerts with no further change. TopBar gives the kind a speech-bubble icon. Failure is logged and the comment is still saved.

**`plays` on share links counts page opens.** Both `/api/share/[token]` and `/api/projects/share/[token]` increment it on every page load. `/links` (metric tile, header meta, card and row captions, detail popup) and `ContentShareModal` now say "opens", through `lib/links/share-link.ts#shareOpensLabel`. The column is unchanged.

Tests: `lib/crm/project-send.test.ts`, `lib/notifications/share-comment.test.ts`, `shareOpensLabel` in `lib/links/share-link.test.ts`, and new route tests for the invite route (5) and the share comments route (4). 7 of those 9 route cases fail against the old routes; the other 2 pin unchanged behaviour (no row without `contact_id`, no notification for a refused view-only comment).

Not changed: `/links`' "Downloads" tile counts links that allow downloads, not downloads.

## 2026-09-29 - Artist Relationship Workspace, phase 1 (migrations 122–126)

Builds phase 1 of the Artist Relationship Workspace plan. A contact linked to a project, or given a portal, becomes an artist workspace. Each artist gets one permanent private portal. Decisions are stored per artist and beat. Engagement and the relationship stage are worked out from activity. Rules are in CLAUDE.md "Artist workspace + portal"; product behaviour is in AGENTS.md "Producer: work with an artist".

**Migrations (numbered 122–126, not the planned 121–125).** `121_share_full_playback.sql` already exists on the unmerged branch `claude/lucid-ride-5j0gql`.
- 122 `project_contacts` (artist ↔ project, carrying the portal permissions)
- 123 `contact_track_states`, plus a one-time copy of `beat_sends.status` (newest send wins; sent/opened not copied; `ON CONFLICT DO NOTHING`)
- 124 `tracks.beat_track_id`, `track_collaborators.contact_id`, `contacts.avatar_url`
- 125 `artist_portals`
- 126 `project_shares.contact_id`, backfilled from `invited_email`

Every new table is owner-only under RLS (writes also need `is_producer()`), and has a `SECURITY DEFINER` same-owner trigger. None is applied on Supabase yet (MIGRATIONS.md).

**Pure logic** (Vitest):
- `lib/contacts/{decisions,track-engagement,relationship}.ts`
- `lib/artist-portal/{new-items,view,digest}.ts`
- `lib/notifications/artist-reaction.ts`
- New timeline sources in `lib/contacts/activity.ts`: project linked, and beats added since the link, grouped per project and day. Plus stored `portal_opened`, `track_downloaded`, `decision_changed` and `artist_notified` rows. A notify suppresses the derived "Sent X" for the same `beat_sends` row.

**Routes:**
- Producer: `/api/contacts/[id]/{workspace,decisions,portal,notify}`, `/api/projects/[id]/contacts` (+ `/[contactId]`, `/[contactId]/share`) and `/api/tracks/[id]/people`. `beat_track_id` is added to the track PATCH contract.
- Public, allowlisted: `/api/portal/[token]` (+ `reaction`, `play`, `download/[trackId]`).
- `artist_portal` is a new `resolveShareToken` kind. The signed preview and peaks routes serve portal audio with no copy of their own.
- `/api/contacts/[id]/activity` reads the new timeline sources.
- `/api/privacy/erase` erases the portal, artist-written reactions and portal visits before anonymising the contact.

**UI:**
- `/contacts/[id]` in workspace mode has tabs Overview · Projects · Beats · Songs · Activity · Notes, and the identity card shows the stage, portal status, Notify · N new, Copy link and revoke/reissue. Other contacts get a "Start workspace" button.
- The project page has an Artists strip (Share / Notify / Add artist), with a decision pill per artist under each track row. `ProjectTrackList` gained an optional `rowAddon` slot.
- The track drawer has People / Songs built on this / Built on.
- `/artist/[token]` is the portal page: password gate, projects, Beats/Songs library, the share page's `WavePlayer`, Interested/Pass and downloads. Checked at 1280 and 390px.

**Found by the redaction test:** `loadPublicArtworkTheme` returns profile URLs as stored, so a logo saved as `r2://` reached the portal JSON. The portal now passes the theme through `toPortalArtworkTheme`. The storefront and share pages use the same loader and were not changed here.

**Verified against a real database, not only mocks.** `scripts/local-db/` replays 001–126 twice through `scripts/apply-migrations.sh` into Postgres 16. It serves them through PostgREST 12 with RLS, a Supabase-shaped gateway and a fake Resend. Against that stack:
- RLS and trigger probes: anon, a buyer, the producer and cross-owner writes, 10 cases.
- An API smoke run of every route: 42 checks.
- `e2e/artist-workspace.spec.ts`, 6 flows, run three times: start workspace → share → the artist plays and taps Interested → the producer sees it, gets a notification and moves decisions → a later beat is NEW and counted by Notify → a song is built on a beat, the drawer's People lists the artist, the artist downloads, the portal is revoked → a signed-in buyer gets 403 on producer routes.

The spec is excluded from the default e2e run, which still reports 183 passed / 8 skipped. The unit suite is 3014 passing.

**Not in phase 1:** project files (`project_assets`), portal comments, the Artists card view in `/contacts`, search labels, a digest cron, a credit → contact picker (the column exists), and avatar upload (the column exists).
## 2026-09-29 - Chord detection blends basic-pitch into Essentia HPCP (AUDIO-06)

**Comparison.** Synthetic progressions (clean triads, overtone-rich tones with drums, inversions + 7ths + melody, a noisy trap loop, 1 s changes) were too easy: HPCP and basic-pitch (0.3 activation floor) both scored 100%. Real audio separated them. 40 GuitarSet comping takes (CC-BY-4.0, acoustic guitar, 8 per style, fetched by HTTP range from Zenodo), lead-sheet ("instructed") chords reduced to major/minor triads; dim/hdim/aug/sus seconds and seconds where no chord covers 70% are unscored; 997 scored one-second buckets:

| method | all | bossa | funk | jazz | rock | singer-songwriter |
|---|---|---|---|---|---|---|
| Essentia HPCP (AUDIO-05) | 52.7% | 45 | 33 | 38 | 76 | 70 |
| basic-pitch, raw activations | 0% | | | | | |
| basic-pitch, activations > 0.3 | 72.3% | 68 | 57 | 58 | 93 | 86 |
| basic-pitch > 0.3, keys below E3 ×2 | 75.5% | 73 | 61 | 66 | 93 | 85 |
| blend 75% basic-pitch (bass ×2) + 25% HPCP | **77.2%** | 81 | 58 | 68 | 92 | 86 |

Raw activations fail because the model spreads a little probability over all 88 keys, which outweighs the played notes once summed over a second. Weights were chosen on this set (three weights × three bass factors), so treat the last row as optimistic by a point or two. The blend's advantage over basic-pitch with bass ×3 alone (76.4%) is small; HPCP stays in mostly as a fallback.

**Speed.** basic-pitch on tfjs CPU in Node: ~1.3× slower than realtime. In Chromium under the enforced CSP: WebGL hung compiling shaders (no GPU here); CPU ~1.6× slower than realtime; **WASM ~9× faster than realtime** (131 s for 1207 s of audio in Node; 22 s take end to end in 4 s in the browser, model load included).

**Integration.**
- `lib/audio/basic-pitch.ts` reimplements `BasicPitch.evaluateModel` with the same constants and windowing. The package leaks every window's tensors and cannot run on the WASM backend at all: its `prepareData` calls `tf.zeros`, and tfjs-backend-wasm 3.21's `Fill` kernel throws "Unknown dtype undefined". `basic-pitch.test.ts` holds our frames equal to the package's own output (run on CPU) and asserts no tensors leak.
- **On top of #33.** #33 (merged first) moved chords into the shared `essentia.worker.js` as a `chords` task behind `essentia-worker-client.ts`. That layout stays; this change replaces its HPCP loop and adds the basic-pitch stage to that task. Three HPCP defects #33 kept are fixed in both copies: a Hann window with an absolute peak threshold of 0 smeared the chroma (a pure C-E-G read A/A#/G# at ~0.6; with light noise every bin sat near 0.5 and I–vi–IV–V came back as one chord) — now `blackmanharris62` and a floor 40 dB below the frame's loudest bin; HPCP threw on a silent frame's empty peak list — silent frames now contribute nothing; frames were bucketed by their START, so a frame reaching into the next second lent it this one's chord — now by centre, and a bucket mostly silent in HPCP is "N". Every WASM vector is freed per frame.
- `lib/audio/chord-extract.ts` now builds per-second buckets from each source (`hpcpBuckets`, `noteBuckets`) and labels them in `chordsFromBuckets`: each source is unit-normalised and blended 25/75; a second only one source heard uses that source; no note frames means HPCP alone.
- The `chords` task in `essentia.worker.js` carries copies of both and loads `tf.min.js` + `tf-backend-wasm.min.js` with `importScripts`, the three WASM binaries through `setWasmPaths` (a file map, since the bundler hashes names) and the model through `tf.io.fromMemory` (model.json's relative weights path would not survive hashing). `tf.min.js`'s regenerator polyfill evals via `Function(...)` when assigning its global throws; declaring `self.regeneratorRuntime` first avoids it, so the CSP is unchanged. If anything in the basic-pitch path fails, the worker returns HPCP alone with `engine: 'essentia'` and the reason.
- `chords.client.ts` decodes twice (44.1 kHz for HPCP via `decodeMono44k`, 22.05 kHz for basic-pitch) and adds `detectChordsWithEngine`; `runEssentiaTask('chords', …)` takes the basic-pitch payload and returns `{ chords, engine }`. The worker is shared and long-lived, so the model loads once per page.
- Dependencies (exact pins): `@spotify/basic-pitch@1.0.1` (Apache-2.0; used for its model files and as the test reference), `@tensorflow/tfjs@3.21.0`, `@tensorflow/tfjs-backend-wasm@3.21.0`. Only static assets reach the browser, and only when chord detection runs (~2.9 MB). tfjs 3's `@types/webgl2` / `@types/offscreencanvas` clash with lib.dom, so `tsconfig.json` sets `"types": ["node"]`; tests load tfjs via `createRequire` because its typings pull in `@webgpu/types`.

**Verified.** `chord-extract.test.ts` (bucket, bass and blend rules), `basic-pitch.test.ts` (real model: equals the package, no leak, hears C then G), `chords-worker.test.ts` (`essentia.worker.js`'s chords task in a `vm` sandbox with the real tfjs UMD + WASM backend + model equals the TS pipeline; HPCP-only fallback when the model cannot load). Chromium via Playwright against `next start` on a temporary `/store` page (CSP enforced): `engine: essentia+basic-pitch`, a 48 kHz synthetic I–vi–IV–V → `C Am F G` at 0/2/4/6 s, and GuitarSet `00_Rock1-130-A` → `A@0 D@7 A@11 E@15 D@17 A@19` against the annotation's 0 / 7.4 / 11.1 / 14.8 / 16.6 / 18.5; no console errors and no request to another origin. Re-run after merging #33, through the shared worker: same results; a second detection on the same page took 1.2 s against 2.1 s (model cached). A jazz take (`00_Jazz1-130-D`, lead sheet D / G / D / A / G / D at 0 / 7.4 / 11.1 / 14.8 / 16.6 / 18.5) read D@0 G@7 Am@11 D@12 Am@14 A@15 Dm@17 D@19: the changes land, with one-second Am errors and a Dm where the lead sheet has a G voicing with added tones.

## 2026-09-29 - Artist workspace audit fixes: project sends, share comments, link opens

Three gaps found while auditing the CRM for the artist-workspace plan. No schema change.

- **Direct project sends left no trace.** `SendBeatModal` in project mode wrote a `beat_sends` row only when the send was part of a campaign (`/api/campaigns/[id]/targets`). Sent straight to a contact, the invite went out and nothing was recorded: the send never reached the contact's timeline or the nudge queue, and the Resend webhook had no `email_resend_id` to attach opens and clicks to. `/api/projects/[id]/shares/[shareId]/invite` now takes an optional `contact_id` (owner-checked before the email is sent) and records the send. The modal passes it only outside a campaign, so a campaign send is still recorded once, by the targets route. Both routes build the row with `lib/crm/project-send.ts`. Recording is best-effort after the email has gone out (`sendRecorded: false`, logged).
- **Share-page comments notified nobody.** `POST /api/projects/share/[token]/comments` now inserts a `share_comment` notification for the project owner (`lib/notifications/share-comment.ts`), so it reaches the bell and desktop notifications. A failed notification never fails the comment. TopBar gives the kind its own icon.
- **"Plays" on `/links` were page opens.** Both `share_links.plays` and `project_shares.plays` go up once per share-page GET, not per track played. `/links` now labels the number "opens". The column keeps its name.

Tests: `lib/crm/project-send.test.ts`, `lib/notifications/share-comment.test.ts`, new `invite/route.test.ts` (5) and `share/[token]/comments/route.test.ts` (3).

## 2026-09-29 - Detect chords → MIDI in the track drawer

The chord detector (#33 loader fix, AUDIO-06 basic-pitch blend) had no caller. The track details drawer (the Library's right-hand panel) now has **Detect chords** in its Asset Intelligence section (`components/tracks/drawer/TrackChordsPanel.tsx`).

- Runs `detectChordsFromUrl`, shows a busy state (spinner gated on `useReducedMotion`), renders the timeline without `N` rows, and POSTs `{ chords }` to `/api/tracks/[id]/analyze` (the existing chord-only branch). A failed save is a warning toast; the MIDI download still works from the in-memory result. An empty / all-`N` result says "No confident chords found" and offers no download.
- Saved chords: migration 078 (`tracks.chords`) is inside the applied baseline. The library list's column list doesn't include `chords` and this doesn't add it (up to 2000 entries per row, for every track in the vault); the panel fetches `GET /api/tracks/[id]` instead when the row it was handed lacks the key.
- `lib/audio/chord-midi.ts`: `chordsToMidiNotes` (each chord ends at the next; the last at the track duration, or one bar if unknown; `N` and unrecognised labels are rests; root-position triads with roots G3–F#4) and `writeMidiFile` (format 0, track name, tempo, 4/4, note-offs before note-ons at a shared tick so a common tone re-strikes). No MIDI dependency added.
- Tests: `chord-midi.test.ts` parses the written bytes back (header, track length, tempo bytes, VLQ, deltas, C–Am–F–G round trip, empty, all-`N`, single chord); `TrackChordsPanel.test.tsx` (jsdom) covers busy state, timeline, save payload, download bytes/filename, empty result, failed save, and loading saved chords.


## 2026-09-29 - Every share option honoured on every share page (SHARE-01)

Production report: a project shared with a friend, downloads on. The friend could not download, and every beat stopped at 1:15.

Root causes, each confirmed in a browser against the old code (`e2e/share-options.spec.ts`):
- **No downloads anywhere.** `recipient_kind` is `NOT NULL DEFAULT 'client'`, so every share renders one of four variants. None had a download control. The working button lived in a default layout no share reached.
- **Silent Play in the project page's producer / rapper / friend variants.** Only the client variant mounted the player container. `useWaveSurfer` returned early, and `play()` was called 0 times after picking a track.
- **1:15 everywhere.** The share stream preferred `tracks.preview_url`. PR #17 (2026-09-27) generated a 75 s clip for every beat for the storefront, so from then on every share was clipped. Nothing on the share controlled it.
- A failed download called `setError`, which replaces the whole page.

Changes:
- `components/share/ShareActions` (downloads, playback label, collaboration entry) is rendered by every variant through a new `actions` slot. All variants mount the player container. `useWaveSurfer` takes `resetKey` so the player rebinds when a commenter/editor switches to the collaboration view and back.
- Per-share playback (`full_playback`, migration 121): full track by default, or the 1:15 preview. `lib/share/playback.ts` holds the rules, `lib/share/playback-url.ts` the signed URL. Full never hands out the CDN clip. Create/edit routes (`/api/share`, `/api/share/[token]`, the three `/shares` create routes, both project-share PATCH routes, `/api/links`) accept it through `writeWithPlayback`, and it is set in ContentShareModal, QuickShareModal, SendBeatModal and the `/links` menu and popup via `components/share/PlaybackChoice`.
- Share media grants: 15 min → 4 h, so a long session on a full track keeps playing after seeks. Revocation and expiry are still checked per request.
- Downloads save under the server's Content-Disposition name (`lib/share/download-filename.ts`), so WAV masters are no longer saved as .mp3. Errors are toasts.

Not changed: the email route from earlier in this conversation (`lib/share/email-share.ts`) was re-checked. It requires `share_links.user_id` = producer, and `/api/share` sets it on insert.

Tests: `lib/share/playback.test.ts` (15), `lib/share/download-filename.test.ts` (6), grant TTL cases, and `e2e/share-options.spec.ts` (28, all fail on the old code).

## 2026-09-29 - Artist Relationship Workspace, phase 2

Builds on phase 1 (migrations 122–126). Migrations **127–129**; the branch also merges `origin/main` (#34 SHARE-01, #35 the phase 0 fixes from another branch — main's versions kept, #36 chords).

- **Project files** (127 `project_assets`): project page Files section (drop or add, rename in place, kind, per-file "In portal", delete with confirm), workspace Files tab (project files + the artist's track WAVs/stems, with "downloaded" per artist), portal Files tab (open / download). Private bucket only; extension allowlist decides the MIME; ≤4 MB through the app, larger via presigned PUT + register, and register only accepts a key this project's presign minted. New files count toward Notify and appear in the digest ("File: Lyrics").
- **Portal comments** (128 `project_comments.contact_id`): per-beat threads (optionally pinned to the playhead) and per-project notes in the portal; `portal_comment` notification + timeline row; the producer answers from the workspace's Activity tab (and replies from the project comments panel stay in the thread). Share pages filter portal threads out; `can_comment` gates posting.
- **Daily digest** (129 `artist_portals.auto_digest`, `/api/cron/artist-digest` 17:00 UTC): opt-in per artist from the portal ⋯ menu; sends through `sendPortalDigest`, at most once per 20 h, idempotent.
- **Artists card view** on /contacts (`/api/contacts/artists`, pure `summarizeArtist`), **per-artist totals** (played / downloads, 90 days) in the workspace header, **search** labels (song → artist, files, artists; palette contacts now open the contact), **credit → contact** linking in the track drawer's credits, **contact photo** upload.
- Fixes found on the way: Notify / Artists strip / digest counted archived portal projects (membership already excluded them); an INSERT into a missing table comes back from PostgREST as an empty 404, so the assets POST now probes with a read before storing anything; erasure also removes the artist's portal comments.
- Ops: `scripts/ops/bundle-migrations.sh` + `supabase/apply/pending.sql` (112–129 for the SQL editor; 112 in a same-effect form without its TEMP table, which the editor drops between statements) + `supabase/apply/verify.sql`; `docs/prompts/apply-migrations.md` is the runbook / agent prompt.

Verification: migrations replayed twice on local Postgres 16 + PostgREST 12, bundle applied twice on a production-shaped database (13/13 applied, re-run a no-op), RLS/trigger probes, every route re-checked with 127–129 removed (reads degrade, writes 503 naming the migration). `e2e/artist-workspace-phase2.spec.ts` (5 flows) + the phase 1 spec: 11/11 on three fresh databases. Unit tests 3,101, tsc, lint, CI-style build and the store-dynamic check pass.
## 2026-09-29 - Store Editor loads the whole catalogue, not the newest 100 (STORE-02)

**Reproduced** with 250 stubbed beats behind `/api/tracks`'s real paging contract, the 30 listed ones being the oldest (all on API page three). On `/store-editor` → Beat Listing, the header said "30 listed · 250 total" and the list showed none of them. They appeared only after pressing "Load next 100 beats" twice.

**Root cause.** `loadTrackPage` fetched one `paged=1&lean=1&limit=100` page (newest first) and stopped. The 100 is `/api/tracks`'s per-request ceiling (`parsePositiveInt(…, 50, 100)`), a server protection and not a product rule, but the editor treated it as the list. Everything downstream saw only that page:
- **Reorder corrupted `/store` order.** Drag and Move up/down write `store_sort_order` 0..n for `allTracks.filter(store_listed)`, the *loaded* listed beats only. Unloaded listed beats kept their old positions and collided with the new ones, so `/store` showed an order nobody chose.
- **Search** went to the server (`q=`) and *replaced* the list with the matches, so a reorder during a search renumbered only the matches.
- The Needs-attention filter, the storefront preview and the license-link prices all covered the loaded page only.

**Fix.**
- `lib/store-editor/track-catalogue.ts#fetchAllTrackPages` follows `nextCursor` to the end, 100 rows per request. It de-duplicates by id, stops on a cursor that does not advance, stops at 200 pages (20,000 beats), and reports `complete`. The editor fills in page by page and is not blocked on the walk. The client-side render window (80 rows, "Load more beats") is unchanged.
- Search is client-side over the whole catalogue (title / key / BPM, the fields the row filter already used). The server search also matched `description`, which the lean rows do not carry.
- Reordering waits for `complete`. Before that it shows a toast instead of renumbering a subset.
- License-link loading now covers every listed beat, 8 requests at a time (`mapWithConcurrency`) instead of all at once.
- `/api/tracks` orders by `created_at DESC, id ASC`. Without the `id` tiebreak, beats sharing a timestamp (bulk upload) could be skipped or repeated across offset pages.

**Tests.** `track-catalogue.test.ts` (250 → 3 requests, exact multiple, empty, progress, dedupe, stuck cursor, page cap, failure, bounded concurrency). `e2e/store-editor-catalogue.spec.ts` at 1440px and 390px: all 30 page-three listed beats render, no "Load next 100" control, search finds beat 150 without a request, and Move down PATCHes `/api/tracks/reorder` with all 30 listed beats and distinct positions. With the old page it fails at the first assertion.

## 2026-09-29 - /api/tracks is owner-only again (STORE-02 follow-up)

Found while fixing STORE-02. `/api/tracks` reads with the service role, which bypasses RLS, so it has to apply the owner rule itself. Migration 097 made `tracks` RLS owner-only and retired the legacy `user_id IS NULL` allowance. The route put it back in both of its branches:
- **Bounded branch** (`paged` / `limit` / `cursor` / `q` / `lean`, used by the library, Store Editor and pickers): `.or('user_id.eq.X,user_id.is.null')`.
- **Legacy unbounded branch**: `scopedList('tracks')`, whose `includeNullOwner` defaults to `true`, the same filter.

Any producer was therefore shown every orphan track. Those rows were not editable, because the owned-row helpers 403 them, so each one was a row whose toggles failed.

Fix: the bounded query uses `.eq('user_id', owner)` and both `scopedList` calls pass `includeNullOwner: false`. `scopedList`'s default is unchanged, because calendar and smart-playlists still rely on it; see "Not changed".

Tests: `route.owner-filter.test.ts` drives the Supabase branch through a query-builder fake that records every filter. It covers the bounded list, the bounded list with search and `store_listed`, and the unbounded list. All three fail on the old route.

**Data note.** No migration adopts orphan tracks (111 did so for contacts only). If production has `tracks` rows with `user_id IS NULL`, they stop appearing in the dashboard. The RLS already hid them from every non-service read. Check with `SELECT count(*) FROM tracks WHERE user_id IS NULL;` and adopt them in a migration if any matter.

**Not changed** (same pattern, other routes): `api/activity`, `api/events`, `api/tracks/[id]/similar`, `api/tracks/tags`, `api/tracks/tags/bulk`, `api/store` (catalogue, playlists, projects), `api/store/facets`, and the `scopedList` default used by `api/calendar` and `api/smart-playlists`.

## 2026-09-29 - Content sections render on /store (STORE-07)

**Reproduced.** A layout with a `text` and a `canvas` section, injected into the real `/api/store` response: both render in the builder, and neither appears on `/store` at 1440 or 390. `renderStoreSection` in `src/app/store/page.tsx` handled only the built-in kinds and returned `null` for `text` / `image` / `video` / `links` / `canvas`.

**Fix.**
- `/store` hands content kinds (`isContentSection`) to the builder's own `SectionRenderer` with a new `live` prop and no `editBlocks`. When `live` is set, empty sections render nothing (`hasLiveContent`) instead of the inspector hint, the text section body placeholder is gone, and the CTA and social links are real links (CTA href through `safeLinkHref`; no `javascript:`).
- The render breakpoint is `renderBreakpointFor(section, viewer)`, not the viewer's breakpoint as-is. The renderer returns null for a hidden breakpoint, and the viewer reads `desktop` until hydration. Visibility stays CSS (`visibilityClasses`).
- Theme: `effectiveStoreTheme` (`lib/store/appearance.ts`, new) layers the profile's accent and text colour under any Design theme colour left at the default. Both the builder canvas and `/store` use it.
- CSP: video embeds are YouTube and Vimeo only, rewritten by `lib/store-editor/video-embed.ts` to `youtube-nocookie.com` / `player.vimeo.com`, and those origins are now in `frame-src` (read from the same module). Images are https or site-relative (`safeImageSrc`). The builder applies the same filters, so the preview no longer shows media that production `/store` would block. The inspector field now reads "YouTube or Vimeo link".
- `links` builds hrefs through `lib/store/social-links.ts`, using the same URL shapes as the hero.

**Tests.** `content-sections.test.ts`, `video-embed.test.ts` (including an assertion that every emitted origin is in `frame-src`), `appearance.test.ts`, `social-links.test.ts`, and three new live-mode cases in `SectionRenderer.test.tsx`. `e2e/store-content-sections.spec.ts` at 1440 and 390 checks the text section (heading, body, CTA link), the canvas block inside its frame, no horizontal overflow, and a phone-only section hidden by CSS. Both e2e cases fail with the old `page.tsx`. `check-store-dynamic.mjs` still passes.

## 2026-09-29 - Store Editor load/save safety, one storefront appearance rule (STORE-03)

Follow-ups found while writing the STORE-02 spec.

- **A failed side-request could wipe the profile.** The Store Editor fetched six endpoints with `Promise.all` and parsed all six bodies with a second `Promise.all`. One non-JSON body (in the e2e environment, `/api/promo-codes` and `/api/licenses`) rejected the lot. The form stayed on `EMPTY_PROFILE`, and the next **Save changes** PATCHed those blanks over the saved bio, socials and prices. `lib/store-editor/initial-load.ts` now loads each source on its own (`loadSource` never throws: a non-2xx, a non-object body and a network error are all `ok: false`). `saveScope` says what Save may write. The profile PATCH needs the profile to have loaded, and the featured-playlist and featured-project writes need their lists. Save is disabled (and refuses in the handler) when the profile did not load. One toast names whatever else failed.
- **Font options.** `/profile` offered `modern` and `minimal`, which the storefront never mapped, so both drew the default face. Both editors now offer the same three (`STORE_FONT_STYLES`: default / serif / mono), and a saved legacy value reads as `default`.
- **One appearance rule** (`lib/store/appearance.ts#resolveStoreAppearance`). STORE-06 (#38) had landed `lib/store/typography.ts#storefrontThemeStyle` for the same three fields; on merge it became the CSS half (it now calls the resolver and takes the layout theme), and its hex check for text moved into the resolver. `/store`, `/store/producer/[slug]`, the Content-mode preview and the Design canvas all resolve accent, text colour and font the same way. A Design theme colour wins only when it differs from the stock theme. Every saved layout carries a full theme, so a producer who only reordered sections keeps their profile accent. The producer page now applies the text colour (it only applied the font), and its API returns `store_layout` from a separate query, as `/api/store` does. The theme panel gained a **Text** swatch. There was no control for theme text before.
- **Cache delay is stated, not fixed.** `/api/store` stays `s-maxage=30, stale-while-revalidate=60`. The save toast now says a change is live within about a minute and a half.
- **`next dev` no longer edits AGENTS.md.** Next 16.3 appends a managed agent-rules block whenever it detects an AI agent; `agentRules: false` in `next.config.ts` turns that off.

Not changed here: `/store` rendering the `text` / `image` / `video` / `links` / `canvas` sections. STORE-07 (#42) did that; a parallel implementation on this branch was reverted in favour of it on merge, and `lib/store/appearance.ts` keeps one `effectiveStoreTheme` for both.

Tests: `initial-load.test.ts` (11), `appearance.test.ts` (10), `e2e/store-editor-load.spec.ts` (2; both fail on the old page). Browser check against `next dev`: a themed layout gives `/store` the theme accent and text, and the producer page the profile text colour and font.

## 2026-09-29 - Project playback through one player (STORE-07)

Task: a project with several tracks should play like a music player — play / pause / seek / switch, navigate away and back — with the player bar and the page never fighting or doubling audio.

Reproduced in Chromium against the old code (stubbed bundle + access payloads, real pages and player):
- **Delivery page played nothing.** `/store/projects/access/[token]` drives `usePlayer` (Play all, every row), but `StoreLayoutClient` treated it as transactional and did not mount `PlayerBar`, which owns `SimpleAudioEngine`. After Play all: zero `<audio>` elements in the document, the button read "Pause", and `MediaSessionBridge` told the OS it was playing.
- **Leaving the layout lied, and coming back auto-played from 0:00.** Bundle → Buy bundle → `/store/checkout` unmounts the player; the detached `<audio>` stops, but the store kept `isPlaying: true`. Back mounted a fresh element that started the track by itself from the top (≈9 s in → 0 s).
- Browsing inside the store (bundle → producer → Back) was already one continuous stream; kept as a guard.

Changes:
- `StoreLayoutClient`: only checkout/download hide the player. The delivery page mounts `PlayerBar` (and gets the bar's bottom padding) but still no cart, install button or voice tag — it is a listening surface for something already bought, not a shopping one.
- `SimpleAudioEngine`: on a real unmount (its element is disconnected — StrictMode's rehearsal unmount leaves it attached and must not pause the first track) it sets `isPlaying/isBuffering` false. A new engine resumes the current track at the store's `progress` (set before metadata, so it becomes the default start position; reapplied after the background offline/preview blob swap). `progress` is reset by every track change, so a stale position can't land on another track.
- `VoiceTagPlayer`: its tag is a detached `new Audio()`, so unmounting never stopped it; the unmount cleanup now pauses it.

No API, contract, schema or storage change. The delivery page's stream is the existing token-gated `/api/store/projects/access/[token]/download?format=mp3` URL the page already rendered as a download link (Range-capable; `<audio>` ignores the attachment disposition).

Tests: `SimpleAudioEngine.test.tsx` (+3: unmount marks paused; remount resumes at position without auto-play; a track picked while unmounted starts at 0 — first two fail on the old engine). `e2e/project-playback.spec.ts` (4: delivery page play all / pause / keyboard seek / next with one element; in-store navigation continuity; checkout → Back pauses honestly and resumes at position; 390 px delivery page) — three fail on the old code. The WAV stub serves Range requests: Chromium cannot seek a resource served without them and restarts at 0.

### Follow-up: dashboard → share page in the same tab

Checked in Chromium against `next build && next start` and the dev server, signed in through the stub Supabase. Every dashboard entry point to a share page (`/links`, BeatLog, contact history, analytics) opens it in a NEW tab, so in one tab this is always a full page load (a pasted URL); the client-side unmount path above never runs here.
- Going there: the dashboard's audio is gone with the page; the share page's WaveSurfer is the only media element playing (counted by hooking `HTMLMediaElement.prototype.play`, since WaveSurfer's element is never in the document).
- Back: not restored from the back/forward cache (`pageshow.persisted` false in production too), so the dashboard reloads, paused, and the bar says Play. Nothing starts by itself.
- **Defect found:** the track's position was lost — about 3 s in before leaving, 0:00 after Back — because `usePlayer` did not persist `progress`. It now does (alongside `currentTrack`; `isPlaying` still never), so the fresh engine resumes there.

Tests: `usePlayer.test.ts` (+2: progress persisted but not `isPlaying`; restored paused after reload). `e2e/project-playback.spec.ts` +1 (dashboard → share → Back; skipped without the stub Supabase URL, like the other dashboard specs); it fails on the old store at the position check. The two resume tests now check the paused element's position BEFORE pressing Play — the first version of the new test passed on the old code because a track restarted from 0:00 reaches the old position within the poll window.

### Follow-up: resume position on store previews (found verifying #40 on production)

Verified #40 on production (`uche-beatstore-g-a.vercel.app`, real "Beat Pack" bundle, real R2 previews; the delivery page with only its access API stubbed, since no real purchase token was available). 16/16 behaviour checks passed, but two numbers were wrong: left checkout at ≈8.9 s, came back at 21.3 s; reloaded at ≈23.4 s, came back at 55.9 s. Both ≈ ×2.39 = 179 / 74.9 — the preview clip is 74.9 s, the track's `duration_seconds` 179 s. The fraction saved was of the clip; the resume converted it back with `duration_seconds`, because a fresh element has no metadata yet and `seekSeconds` falls back to the stored duration. Only store previews were affected (dashboard playback is the full track). The e2e fixture served audio exactly as long as `duration_seconds`, so it could not see this, and its check was only a lower bound.

- `SimpleAudioEngine` resumes with the element's own duration: immediately if metadata is there, else on `loadedmetadata`. The pending resume is keyed to its track id and cleared only once applied, so StrictMode's rehearsal cleanup cannot consume it and a track picked meanwhile never inherits it. The background cached-blob swap (which rewinds on `load()`) re-arms the position it had.
- Tests: `SimpleAudioEngine.test.tsx` — resume waits for metadata; a 75 s preview of a 179 s beat resumes at 9 s, not 21.48 s (the old engine's answer, matching production). `e2e/project-playback.spec.ts` — the bundle page's tracks now claim 3× their clip length, as production's do, and both resume checks bound the position within ±1 s of where playback actually stopped (read from the persisted progress). The old engine fails it: stopped ≈4.9 s, came back at 14.7 s.

## 2026-09-29 - Artist workspace, phase 3: messages, requests, email sign-in, live portal, songs on several beats

Migrations 130–132 (pending on production; `supabase/apply/pending.sql` holds exactly them).

- **Messages + requests** (130, `lib/artist-messages/`): one thread per artist beside the per-beat comments. Portal Messages tab (message, or "Ask for something" with an optional project); workspace Messages tab with open requests (Done / Decline / Reopen), Seen / Emailed markers and an overview callout. Email is a fallback: skipped while the artist is on the portal (10 min) and while an emailed message is unread (6 h). Notifications, timeline kinds and erasure extended.
- **Email sign-in** (131, `lib/artist-portal/sign-in.ts`): per-portal switch in the workspace menu; sign-in link emailed to the contact's own address; stateless HMAC code (15 min) → 30-day httpOnly cookie, bound to portal id + token + email.
- **Live portal** (`lib/artist-portal/pulse.ts`, `/pulse`, `hooks/useVisiblePoll`): fingerprints polled while visible; comments/messages refresh quietly, library changes offer "Show".
- **Songs on several beats** (132, `lib/tracks/song-beats*.ts`, `PUT /api/tracks/[id]/beats`): drawer list with Make main / Remove; the single PATCH mirrors into the table; portal and workspace name all beats.

Bugs found by the real-database run and fixed: PostgREST rejects `or=` on a PATCH ("column does not exist") — the sign-in throttle is a compare-and-set instead; the portal's `?signin=` redemption raced React's double mount effect in dev; a HEAD count on a missing table reads as an empty 404, so the workspace's message counts use a GET; an INSERT into a missing table (portal message) needed the read-first probe. Phase 1 spec: waited for the play request instead of its response (flaked on a cold compile).

Tests: unit (messages 13, sign-in 8, pulse 4, song-beats 7, useVisiblePoll 2); `e2e/artist-workspace-phase3.spec.ts` 5 flows; all 16 real-DB flows pass; routes re-checked with 130–132 dropped.

## 2026-09-29 - Artists apart from contacts, search inside projects, grouped credits

Owner request after phase 3: separate familiar artists from the rest of the contacts, search inside projects, and fewer names per credit on a track.

- `/contacts`: Artists · N | Other contacts · M | Beat log. The table and all its counts run over `splitContacts(...).others` (`lib/contacts/audience.ts`); the Artists view gains a search (name, project, stage). First visit opens on Artists when any exist; the choice is remembered per device.
- Projects: `/api/projects` returns `track_titles` + `artist_names`; `projectSearchMatch` (every word, accent-insensitive, whole-phrase field preferred) drives the list filter and the card's "why it matched" line. ⌘K adds projects via a matching track or artist.
- Credits: `groupCredits` (one person = linked contact, else normalised name) + `visibleCredits` (3, never folds a single one). Remove/link act on the person.

Tests: audience (2), project search (4), credits (5 + 1 jsdom); real-DB flow 6 in `e2e/artist-workspace-phase3.spec.ts` — 17/17 real-DB flows pass. Also fixed two 12px sizes the type-scale guard caught (they were in the phase 3 commit).

## 2026-09-29 - Linked material (step 1 of the roles/linking plan)

Owner request: link a song to its beat, a beat to its loops, and so on, then download or send the set together; one zip. Migration 132 stays as it is.

- Migration 133: `track_links` (instrumental / loop / topline / version, one per pair) + track types `loop`, `topline`. No DO blocks; verify.sql checks that exactly one type check survives.
- `lib/tracks/links.ts`: `mergeLinks` reads `song_beats` (relation `beat`) and `track_links` as one list, both directions, labelled per side; `suggestRelation`; zip naming + README. `links-store.ts` writes `beat` through song-beats-store so the main beat stays in step.
- `/api/tracks/[id]/links` (GET/POST/DELETE), `/api/tracks/[id]/links/zip` (streamed, `lib/tracks/zip-stream.ts`, fflate added as a direct dependency).
- Drawer **Linked** panel: inline search-and-click linking (a Dropdown menu inside the drawer rendered off-screen — found by the e2e), Download all · zip, Share all, Send to….
- Loop/Topline added to every type list (upload, drawer, library filter, analytics, quick share, add-from-library).

Tests: links (7), zip-stream (2, unzipped and compared); `e2e/linked-material.spec.ts` 3 flows on the real database (zip compared byte for byte, share row checked); degradation with 133 dropped: GET works, non-beat links 503, zip works.

## 2026-09-30 - Contact roles (step 2 of the roles/linking plan)

Owner request: artists, producers and labels each get their own tab in contacts with the features that fit (producers → loops, labels → toplines and packs); a contact has a main role and can add one more.

- Migration 134: `contacts.secondary_category`.
- `lib/contacts/roles.ts`: category → group (artist / producer / label / other), `contactGroups` (main first, one extra, workspace contacts with no specific role are artists), `splitByRole`, `otherRoleBadge`, `ROLE_SENDS`, `sentByType`.
- /contacts: Artists · Producers · Labels & A&R · Other contacts · Beat log; the table and its stats run over the tab's people. Producers / Labels open with `RoleSummaryStrip` (`/api/contacts/roles`), with "Show all N" (the first version cut at 9 and hid a producer who had never been sent anything — caught by the e2e). Artists without a workspace are listed under the cards.
- `SendBeatModal`: `initialMode` + `typeFilter` (a clearable "Loops only" chip).
- Contact page: `ContactRoleFields` (Role + Also) replaces the free-text Category field.

Tests: roles (7); `e2e/contact-roles.spec.ts` 3 flows; all 23 real-DB flows pass.

## 2026-09-29 - Store Editor video section: link reachable, real size control (STORE-08)

Producer report: in Design, a video section's size couldn't be changed and a URL couldn't be pasted.

**Reproduced** at 1366×768. The inspector (`SectionInspector`) had `overflow-y-auto` but no bounded height. Its `<aside>` wasn't a scroll container, so the inspector grew to its content height (626px) inside a 526px panel, and the builder frame's `overflow-hidden` clipped the rest. The video link was the last control, drawn at y=842 against a panel bottom of 768: unreachable by mouse or wheel. Paste itself was fine. The only size control was Width (Narrow 720px / Wide 1400px / Full), and Wide and Full look the same at store widths. The inspector also offered a Columns row that no content section reads.

- The aside is `overflow-hidden` and the inspector `h-full`, so the panel scrolls.
- For text, image and video, the content fields come first. For image and video that means the link, then a new **Size** slider, then Heading. The layout controls follow.
- **Size** is `content.mediaSize`, a percentage of the section's content width (25–100, step 5, default 100), positioned by the section's Align. `mediaSizePercent` and `mediaAlignMargins` in `lib/store-editor/content-sections.ts` hold the rule. `SectionRenderer` applies it to image and video, so the canvas and `/store` agree. Missing or malformed values read as 100%, so existing layouts are unchanged.
- `columns` is removed from `sectionCapabilities` for text / image / video / links / canvas: none of them reads it. Two existing tests asserted text supported it and were updated. A copied style no longer carries columns onto a text section.
- The link inputs are `type="url"`.

Tests: `content-sections.test.ts` (size clamp and default, align margins); `layout.test.ts` (no Columns on content kinds); `SectionRenderer.test.tsx` (live video at 60% right-aligned; unset image at 100%); `e2e/store-editor-video-section.spec.ts` at 1366×768 (link on screen without scrolling, a real ⌘V/Ctrl+V paste, the no-cookie embed on the canvas, no Columns, the slider halves the drawn width, the panel wheel-scrolls, `mediaSize: 50` in the autosaved layout). The e2e fails on the old code at the first assertion (link at 842 > 768).

## 2026-09-29 - Design layouts were never saved: `/api/profile` dropped `store_layout` (STORE-08, part 2)

Reported: "the video doesn't appear on the final store". CSP and rendering were fine (prod `/store` `frame-src` already lists `youtube-nocookie.com` and `player.vimeo.com`; STORE-07 renders content sections). Prod `/api/store` returned `creator.store_layout: null`.

Root cause: `POST/PATCH /api/profile` builds its row from a destructured whitelist and `pickProvidedProfileFields` keeps only those keys. `CreatorProfilePatchSchema` has accepted `store_layout` since it was added, but the route never named it, so it was discarded and the route still answered 200 with the profile. The builder trusted the status, showed "saved", and nothing arranged in Design ever reached the database. `git log -S store_layout -- src/app/api/profile/route.ts` is empty: it was never there. A schema-vs-route diff found no other dropped field.

Changes:
- `src/app/api/profile/route.ts` names `store_layout` (null clears it; absent leaves it alone).
- `lib/store-editor/layout-save.ts#layoutSaveProblem`: the builder's `persistStoreLayout` now fails the save when the returned row does not hold the sent section ids in order, so a silent drop can never read as saved again. Ids, not bytes: `jsonb` reorders keys.
- `e2e/store-layout-persistence.spec.ts`: Design → video → autosave through the real route into the local store → row read back → reload shows it in the builder → `/store` renders the `youtube-nocookie` iframe at the chosen size. Verified it fails without the route change (200, no layout). `store-editor-video-section.spec.ts`'s stub now echoes the layout like the real route.
- `supabase/MIGRATIONS.md`: 113 marked applied; the prod `store_layout` key can only come from its own select, which fails without the column.

Note for the producer: layouts arranged before this deploy were never on the server. Store Editor → Design → History (IndexedDB, per browser) may hold snapshots of them to restore; restoring autosaves. `/store` is edge-cached for up to ~90 s after a save.

In this sandbox the embed itself shows Chromium's error page: `ERR_CERT_AUTHORITY_INVALID` from the sandbox's TLS proxy, reproduced on a blank page with no CSP. Not an app issue.


## 2026-09-30 - Fixes from testing, Labels like Artists, portals shaped by role (step 3, mig 135)

Producer feedback after testing steps 1–2.

**Linked panel search showed nothing.** Not reproducible locally with real keystrokes: the API and input were fine. The likely cause is that search only matched title, description, key and BPM. A producer typing "loop" or "topline" to find their loops got nothing unless a title said it. The panel also showed nothing at all until something was typed, and a failed request looked the same as no match.
- `lib/tracks/links.ts#linkSearchParams`: a type word ("loop", "loops", "topline", "inst"…) searches the type, and anything else searches titles. With nothing typed, it lists the 40 most recent tracks.
- `rankCandidates` puts the types that fit this track first (a song: beats, instrumentals, toplines, loops).
- The panel always lists candidates ("Recent · click to link" / "Matches"). It says when loading fails, and an empty search names what to try.
- The panel moved below Asset Intelligence. The relation Dropdown ("Auto") and the chord buttons are now 28px tall.

**/contacts header.**
- The tab bar was inside `PageHeader`'s `actions`, which squeezed the description into a one-word column and pushed the tabs off the edge. The tabs now have their own row, scrolling sideways on a phone.
- The description is shorter: "Artists, producers, labels, and everyone you send music to."

**Labels & A&R works like Artists.**
- Workspace cards (`ArtistsCardView kind="label"`) are followed by the labels without a workspace (`RoleSummaryStrip` with `excludeIds` + `heading`), with their sends. There is no table.
- The workspace cards are now split by role. Before, a label with a workspace also showed as an Artists card and counted in the Artists tab.

**Portals shaped by role** (`lib/artist-portal/audience.ts`, mig 135 `project_contacts.pitch_note`). There is still one portal per contact, and the main role picks its shape:
- **Producer:** loops first and "Loops & beats". Each row has **Ask for stems**: a normal portal request, so it reaches the producer's open requests and notifications. The button reads "Stems ready · ask" when `stems_status = 'done'`.
- **Label:** toplines first, projects shown as "Packs", and each pack opens with the pitch written for that label. The pitch is edited inline on the workspace Projects tab and stored per link, not per project.
- **Artist:** unchanged.
- Only wording and order change. Membership, downloads and comments are untouched.
- `portal.audience`, `project.pitchNote` and `track.hasStems` are explicit view fields, and the redaction test's field lists were updated.
- Pitch notes are read in their own query, so the portal and the workspace work before 135 is applied. Saving a pitch then answers 503 naming 135.

Tests:
- `links.test.ts`: the picker query and ranking.
- `audience.test.ts`.
- Portal route test: artist default, and label order + pitch.
- `e2e/portal-roles.spec.ts` (real DB):
  - producer: order, Ask for stems → open request in the workspace;
  - label: pitch written in the workspace → shown on the pack; Packs; order;
  - artist: unchanged.
- `npm run e2e:real-db`: 26/26.

Bundle: `supabase/apply/pending.sql` = 130–135, run locally, verify all `applied`.

## 2026-09-30 - Library "See all" keeps the row's filter (STORE-11)

**Reproduced** (Chromium, `/library` Browse, 1440 and 820 wide, stubbed tracks with a decoy per row): every track row's "See all →" (WIP, MAQ, Finished, each genre, In your store, Top rated) opened All tracks with all 8 tracks and the Filters button reading "no filters". Focus also fell to `<body>`, because the clicked row unmounts with Browse.

**Root cause:** `onSeeAll={() => setBrowseMode('all')}` was one closure for every row. It never read the row's `cfg.filter`, and All tracks is driven by the separate `filters` state, so the row's criteria were dropped at the click. Nothing downstream lost it; it was never sent.

Changes:
- `lib/library/home-row-filters.ts#filtersForHomeRow` (pure, Vitest-covered) translates a row's `HomeRowFilter` into `LibraryFilters` using existing facets only: genres, statuses, single `type`, `storeListed` -> triage stage `listed`, `notStoreListed` -> the other stages, `minRating` -> rating `atLeast`. The clicked row's criteria replace the same dimension of the current filters; every other filter the producer set is kept. A test re-states row membership and filter membership independently for every default row and asserts they select the same tracks, so a new `HomeRowFilter` field the translator forgets fails there.
- `library/page.tsx`: `handleSeeAll` applies it, clears the highlighted smart playlist (its filters no longer match), switches mode, and moves focus to the "All tracks" toggle. Both mode toggles gain `aria-pressed`. `HomeRow` gets a `data-testid`.
- Not changed: playlists / projects rows (real links to their own pages), the "Recently played" row (has no See all), the API, schema and RLS.

Tests: `home-row-filters.test.ts` (21); `e2e/library-see-all.spec.ts` (20: each of the 8 rows x 2 viewports shows exactly its members, keyboard focus lands on the All tracks toggle, a hand-picked genre filter survives a See all on another row). All 10 desktop cases fail on the old code (7 extra tracks shown; focus on body). Below 640px Browse rows are not rendered (mobile is All tracks only), so there is no See all there.

Known and left alone: `sortBy` is not carried (All tracks has its own sort and no "plays" sort); filters and browse mode are component state, not in the URL, so a refresh returns to Browse with no filters (as before this change); Browse rows apply only genre / state / type from the shared filters, so a BPM or key filter narrows All tracks but not the rows.

### Follow-up: the four gaps left by STORE-11 (sort, URL, row filters, multi-type)

The first pass listed four things it did not fix. All four are now fixed.

- **Sort carried.** All tracks gains **Most played** (`plays`, from the same `/api/analytics` counts the rows already used; never-played tracks keep newest-first among themselves). See all sets the sort as well as the filters: `sortForHomeRow` (`lib/library/sort-modes.ts`) maps newest -> recent, plays -> plays, rating -> rating, alphabetical -> title, and no `sortBy` -> recent (what an unsorted row renders). The sort mode list is one const shared by the dropdown, the URL codec and See all.
- **View state in the URL.** Browse/All, the whole Filters menu and the sort round-trip through the query string (`lib/library/view-state.ts`; `?view=all&status=needs_work&sort=rating`). Only non-defaults are written, so an untouched library has a clean URL; multi-value facets repeat the key (no delimiter a genre name could contain); decoding drops anything the filters could never match (unknown type/stage/status/sort, non-numeric bpm) rather than rendering an empty library. The page reads it once on mount and mirrors state with `history.replaceState` (no history entries, no `useSearchParams`, so no Suspense boundary). The mirror effect is gated on a `urlReady` STATE flag, not a ref: a ref would let it run in the same commit as the read and write the default state over the URL it was about to apply. Phones always show All tracks, so they never write `view`. Search text and page number are deliberately not in the URL. A restored filtered URL opens the filter panel so the filters are on screen.
- **Rows honour every filter.** The rows applied only genre / state / type, so a BPM, key, scale, rating, stage or offline filter narrowed All tracks and left the rows untouched. Both views now call one predicate, `matchesLibraryFilters` (`lib/library/filter-tracks.ts`). (Free-text search is still the toolbar's and is applied by All tracks only; "Recently played" comes from player history and is unfiltered.)
- **Multi-type.** `LibraryFilters.type` (single) became `types` (a set): the Type menu is multi-select (with an "All" item that clears), each selected type is its own chip, and a Browse row spanning several types now carries them all. Saved smart playlists still work: `deserializeFilters` reads the legacy `type: 'beat'` / `'all'` and the older `typeFilter` sibling into the set, and only `types` is written.

Still true: when a row and the current filters both define genres, the row's genres replace the producer's (an OR-set cannot express "has Drill AND Trap"), so See all can show a superset of what a doubly-narrowed row showed.

Tests: `filter-tracks.test.ts`, `view-state.test.ts`, extended `home-row-filters.test.ts` (unit); `e2e/library-see-all.spec.ts` now 34 cases (adds: In your store opens Most played biggest-first, Top rated opens Rating, reload keeps filter + mode + sort, clean URL, garbage URL ignored, rows honour a BPM filter, Type multi-select + reload). The BPM-rows case fails if the rows go back to their own predicate.

## 2026-09-30 - Creator links resolve to real destinations on every public surface (PROFILE-02)

Reported: the producer's social / website / email links should be direct destinations, safely.

**Reproduced** on `/store/producer/[slug]` (API stubbed with the shapes a producer actually pastes; 1280 and 390 px). `creator_profiles` stores these as free text (`/api/profile` only caps length), and six public surfaces interpolated the raw value into `href`: `https://instagram.com/uche` became `instagram.com/https://instagram.com/uche`; a bare `open.spotify.com/…` became a relative link into our own site; `javascript:…` in a URL field was emitted verbatim; a `mailto:` took whatever was stored (`?cc=`, `,`). The surfaces also disagreed with each other (`twitter.com` vs `x.com`).

Root cause: the first wrong layer is read/render, not storage. The one validator that existed (`webUrl`, in `lib/store/social-links.ts`) only fed the storefront `links` content section.

Changes (no schema, API or contract change; validation at read time also covers rows already stored):
- `lib/store/social-links.ts#resolveCreatorLink(kind, raw)` — instagram / x handles accept `handle`, `@handle` or a pasted profile URL and are validated against each network's handle rules; website / Spotify / SoundCloud accept http(s) or a bare domain, and refuse other schemes, protocol-relative, `user:pass@host` and dotless hosts; email must be a plain address. Anything else resolves to null and the caller renders nothing. `storeSocialLinks` now goes through it.
- All surfaces use it: `ArtistBioBlock`, `ProducerProfile` (bundle / playlist / delivery pages), `/store/producer/[slug]`, `/store/[id]`, the client share variant (its "Get in touch" heading no longer shows with zero pills), and the access page's contact link. X is `x.com` everywhere.

Tests: `social-links.test.ts` (resolver: shapes, hostile schemes, userinfo, mailto injection, empties); `creator-link-guard.test.ts` (source guard: fails on any raw handle/URL/mailto interpolation — names 17+ sites on the old code); `components/store/creator-links.test.tsx` (hero + ProducerProfile hrefs); `e2e/creator-links.spec.ts` (producer page at 1280 and 390: every link clicked and its popup URL checked, `javascript:` renders nothing and nothing executes, no Links panel when nothing is usable — fails on the old page).

Not changed: the profile editor still accepts any text (a save-time "this isn't a link" hint would be the follow-up); handles keep Instagram's / X's own character rules, so a handle those networks would reject shows no link.

## 2026-10-01 - Upload round trips, one player under the share vinyl, Download on the row (SHARE-02)

Reported: ten WAVs (~200–300 MB) took ~10 minutes to upload; the vinyl and waveform on a share page were not one player; Download should be on the beat; share track rows should look like the library's.

**Upload.** Not reproduced: no timing was taken, and 300 MB in 10 minutes (~0.5 MB/s) may simply be the producer's uplink, in which case no code makes it faster. What the code did show: every 8 MiB chunk made two JSON calls (sign, confirm), each with a session lookup and a Supabase auth check, and `DropZone` ran up to 6 whole-file decodes in the same tab as the transfer. Changes: `POST /api/upload/part` accepts `partNumbers` and signs a file's chunks in one request (the manager asks once per file, falls back to per-chunk signing on any failure, and drops a cached URL when its chunk fails so the retry signs fresh); analysis concurrency 6 -> 2. Chunk size, parallelism, `/complete` and resume are unchanged on purpose.

**Share vinyl.** `ShareWaveformVinyl` only drew the page's waveform when given `waveRef`; producer / rapper / friend never passed it, so it mounted a second `WavePlayer` (global `usePlayer`) while the sound and the disc ran off the page's `useWaveSurfer`. The variants now take `waveRef` and the page no longer mounts the hidden duplicate container for them.

**Rows.** `components/share/ShareTrackRow` replaces the hand-drawn lists in all four variants (client included) and is laid out like the library's All tracks row: bordered row, 48px cover with the play glyph, semibold title, BPM | key | type line, a Time column, and a Download button on the row when the share allows it (a sibling of Play, not nested). Narrow lists (the producer sidebar) pass `compact`: no Time column, the length rides the meta line. The client variant keeps its split (cover plays, title opens the licence drawer) and passes its price/licence pill as `trailing`. `ShareActions` keeps its block (playback label, downloads-off notice, collaboration entry).

Tests: part route batch cases; `ShareTrackRow.test.tsx`; `e2e/share-options.spec.ts` +9 (disc spins and there is one vinyl waveform; Download on the row; no row download when off) — 37 passing.

**Store.** `/store` now follows the same row and card anatomy. `StoreListView`: each beat is its own bordered row (48px cover with the play glyph, semibold title, BPM | key | type line) instead of dividers inside one panel; the Time and Buy columns are wider (76px / 272px) because two prices were running into the length. `BeatCard`: cover with hover play + BPM/key badges, title and type BELOW the art (it was overlaid on a scrim), buy strip under the meta; wishlist heart, Sold/Free tag and the momentum line are the store's additions. `BandcampRemixCard` (remix type) is unchanged. E2E hooks kept: `[id^="beat-"]`, `li ... p.truncate.font-semibold`, the "Lease" label.

Not done: any measured before/after of upload time. Prompt: `docs/prompts/upload-speed-and-share-player.md`.

## 2026-09-30 - Save-time warning for links the storefront will not show (PROFILE-02 follow-up)

PR #48 made the storefront refuse unusable handles / URLs / emails instead of rendering dead links. The other half: the producer only found out when a visitor could not click. The profile is still stored exactly as typed (a half-filled form must not lose its other fields), but saving now says which links are hidden.

- `lib/store/social-links.ts`: `unusableCreatorLinks(fields)` (labels of filled fields that `resolveCreatorLink` rejects) and `unusableLinksWarning(fields)` (toast copy, or null). Same resolver as the storefront, so the warning cannot disagree with what renders.
- `/profile` fires it after "Profile saved"; `/store-editor` fires it as soon as the profile PATCH succeeds, so it also shows when a later playlist/project update partly fails.

Tests: `social-links.test.ts` (labels, silence for empty/valid, toast wording); `e2e/profile-link-warning.spec.ts` at 1280 and 390 px through the real page (save still posts the typed value; a pasted profile link, `@handle` and bare domain stay silent; fails without the change). The Store Editor call site is covered by the shared helper and `tsc`, not by its own e2e.

## 2026-10-01 - Favorites and buyer accounts: the signed-in marker follows the auth cookie

Reported: favorites and buyer accounts "don't show up" — hearts tapped while signed in did not save to the account or come back on another device.

**Traced, not reproduced against a database.** `/api/store/me`, the `set_favorite` action, `buyer_favorites` (mig 060, applied) and `/api/store/account/me` all read correctly, and the unit suites around them passed. The break is on the client, in how a device knows a buyer is signed in. `buyerIdentityQuery()` returns the session identity only when a `localStorage` marker (`antigravity-buyer-session-mode`) is set, and the only place that ever set it was `/store/account/me`. The Supabase session lives in a cookie and outlives that flag: Safari purges `localStorage` after a week without a visit, a site-data clear removes it, and `dispatch` / `fetchBuyerLibrary` delete it on any 400, including one transient auth refresh. With the cookie alive and the marker gone, `setFavorite` returned `No buyer session` (swallowed — the heart still fills locally) and `syncWithAccount` found no identity and never pulled the account's hearts in. The buyer looked signed in everywhere except to the code that writes the favourites.

Root cause: a second, weaker copy of "is a buyer signed in" kept in `localStorage` and written from one page, instead of reading the auth session that already exists.

Changes (no schema, API or contract change):
- `lib/buyer-session.ts#reconcileSessionMarker(hasSession)` — makes the marker agree with the session, returns whether it changed.
- `StoreLayoutClient` reads `auth.getSession()` (a local cookie read, no network) on every store navigation and reconciles the marker before `syncWithAccount` runs. A transient 400 that cleared the marker is now repaired on the next navigation, and a signed-out device drops a stale marker.
- A legacy delivery token still works, and the session still outranks it (`buyerIdentityQuery` unchanged).

Tests: `buyer-session.test.ts` (3 new): a lost marker with a live session is restored and the next heart POSTs to `?session=1`; a gone session clears it; agreement reports no change.

Not changed: the session is shared with the producer's dashboard login, so a producer browsing `/store` while signed in now syncs hearts under their own email and `upsertLeadContact` creates a lead for them (as opening `/store/account/me` already did). Skipping that needs the server to know the producer's email; left for a follow-up. `syncedIdentity` is keyed on the query string (`session=1`), not the user id, so switching accounts without signing out through `/store/account/me` would not re-sync until reload.

## 2026-10-02 - Buyer download system: held exclusives, quiet failures, same-origin URLs (BUYER-05)

Task: make the post-purchase download path (`/store/download` → `/api/store/delivery` → `/api/store/download-file`) demonstrably tied to purchase and permission.

**Audited, already correct (tests added, no change needed):** unknown session → 404, missing params → 400, track outside the purchase → 403, refunded/disputed (`download_unlocked = false`) → 403, MP3-only tier cannot reach WAV/stems, a WAV master cannot be streamed through an MP3 entitlement, an expired/refunded project link → 403, and `download-file` already hid internal errors.

**Reproduced and fixed** (route tests failed before the change):
- **A double-sold exclusive stayed downloadable.** The webhook claims exclusivity with a conditional UPDATE; the loser's `license_purchases` row is flagged `needs_refund_review` but written with `download_unlocked = true`, and neither route read the flag. Both routes now ask `lib/store/purchase-access.ts#purchaseAccess`; a flagged row answers 403 with a "producer is reviewing this" message. The hold ends when the producer marks the sale reviewed on /sales (documented as "once you've refunded") or when the refund webhook clears `download_unlocked`. The /sales badge tooltip says so.
- **`/api/store/delivery` returned `errorMessage(err)` on a 500**, i.e. DB/storage internals on a public route. `download-file` had been fixed already; delivery now logs the detail and returns a fixed sentence.
- **`download-file` ignored a failed purchase lookup** and fell through to the project branch, answering 404 "Purchase not found" for a paid buyer on a transient (or missing-column) error. It now throws → 500.
- **The page saved silently on failure.** An `<a download>` at a route that answers 403 JSON shows nothing on the page (Chrome files a failed download). `lib/store/download-failure.ts#probeDownload` asks the route for one byte (`Range: bytes=0-0`) first; a refusal toasts the route's own sentence (4xx only; a 5xx gets a fixed line), a pass saves.
- **Download URLs are relative** (they were `NEXT_PUBLIC_APP_URL`-prefixed). The pre-check is a `fetch`, which a different origin (www vs apex, a preview alias) would block by CORS, and the file should come from the origin the buyer is on anyway.

Tests: `purchase-access.test.ts`, `download-failure.test.ts`, route tests for both routes (+12), `page.test.tsx` (jsdom), `e2e/store-download.spec.ts` (1280 and 390 px, API stubbed, real browser download event and filename). Not run against a real database: both routes use the service client, so RLS does not apply to them; the authorization is the route code, which the route tests exercise.

Not changed (see report): 

Follow-up (same PR): `/api/store/projects/access/[token]/download` now logs the detail and returns a fixed "Download failed" on a 500 (new `route.test.ts`; also covers 404 for unknown/expired token).

Follow-up (same PR): the flagged buyer's email. `runFulfillment` step 4 re-reads `needs_refund_review` and, when set, sends `lib/store/held-purchase-email.ts` ("Your purchase is being reviewed": payment received, exclusive sold at the same moment, producer will be in touch) instead of "your files are ready" — no download button, no license PDF attached. Same `deliverFulfillmentEmail` job key, so retries stay idempotent.

**A hazard this exposed, fixed here:** the webhook decided "double sale" from a failed conditional claim alone. A re-delivered event re-runs fulfilment for a purchase that already claimed the track, the claim fails against itself, and the legitimate winner was flagged. Harmless while the flag was a badge; with the flag now holding downloads and triggering this email it would lock out the buyer who paid first. `lib/store/exclusive-claim.ts#trackHeldByAnotherBuyer` now requires another LIVE exclusive purchase of the track (unlocked and not itself flagged — the loser's row also names the track) before the flag is written; if that lookup errors it falls back to the old behaviour (flag). Tests: webhook loser and winner-retry cases (both failed on the old code), `exclusive-claim.test.ts`.

Not changed: the license PDF is still generated and stored on a flagged row (just not emailed); `/api/sales/resend` and `/api/store/orders/resend` will still email the download link to a flagged buyer, which then shows the hold message.

Follow-up (same PR): the partial-refund rule. `charge.refunded` fires for every refund, and the handler treated each as a full one: status `refunded`, downloads revoked, bundle link expired and, for an exclusive, the track re-listed (`exclusive_sold = false`) while the buyer still held the license. `lib/store/refund-rule.ts#refundAccessEffect` now decides: dispute → revoke; `refunded: true` or `amount_refunded >= amount` → revoke; a partial refund → keep. A kept partial refund changes nothing in the DB and writes a producer notification ("Partial refund — $10.00 of $300.00 … refund the rest in Stripe to revoke them"). An event whose shape cannot be read revokes, as before. The last of several partial refunds arrives with `refunded: true` and revokes then.

Found alongside, same branch: refunding the LOSER of a double sale — the way a held purchase is resolved — re-listed the track for sale while the winner still held it exclusively. The re-list now skips any track another live exclusive purchase holds (`trackHeldByAnotherBuyer`).

Tests: `refund-rule.test.ts`; webhook cases for partial (no writes but the notification), full-with-amounts, dispute, and loser refund (the partial and loser cases fail on the old handler). 

Follow-up (same PR): download audit log and rate limit.

**Audit log, no migration.** One `store_events` row (`event_type: 'download'`) per file granted or refused on a known purchase, written by `lib/store/download-audit.ts` from `/api/store/download-file` and the bundle-token download. `store_events` was built open ("new event types never need a migration"), already has producer-only read RLS and a salted IP hash, and the funnel/analytics readers ignore types they don't know. The public `/api/store/event` endpoint validates a closed enum that excludes `download` (tested through the real schema), so the log cannot be forged from a browser. A new table would also have needed a migration number: 136–138 are claimed by `claude/happy-bardeen-rnosf3` / `label-os/*` and 139 by #64. Metadata: purchase kind, purchase id, format, outcome, and for a refusal the reason (`revoked`, `under-review`, `expired`, `track-not-in-purchase`, `format-not-permitted`, `file-missing`). It deliberately omits the Stripe session id and bundle token (bearer credentials). The write is best-effort and awaited, so a failed insert is logged and never blocks a paid download. The page's one-byte pre-check sends `X-Download-Probe` and a resumed download asks for the middle of the file; neither counts (`shouldLogGrant`). Unknown sessions/tokens are not logged: no seller to attribute them to, and a flood of guesses is not an audit.

**Rate limit, no migration.** The durable limiter already existed (`rateLimitDurable`, mig 074, in-memory fallback). `/api/store/download-file` and the bundle-token download share a per-IP bucket of 240/min; `/api/store/delivery` (which returns the buyer's email for a session id) gets 60/min. 429 + `Retry-After: 60`, checked before any lookup. The page shows the route's sentence.

**Not built:** anything that READS the log. The rows are queryable by the producer (RLS), but /sales shows no "downloaded N times / last on" yet — that is the natural next step and needs a join on `metadata->>purchase_id`. Also not done: a per-purchase download cap, and retention for old `download` rows.

Tests: `download-audit.test.ts` (rule, row shape, no credential, hashed IP, never throws, forgery guard), route tests for all three routes (11 fail on the old routes), page 429 case.

Follow-up (same PR): a lease on a WAV master.

**The defect.** A lease tier promises `['MP3']`. `delivery` only advertised the master's own format, and `download-file` (correctly, since the earlier security fix) refused a WAV to an MP3-only tier. For a track whose `audio_url` is a WAV — the common case — the buyer paid, the page said "No files available for download", and nothing could be fetched. Checkout had let the sale through. Reproduced as route tests (delivery listed nothing; download-file answered 403) and then end to end.

**The fix, without a schema change.** The first design was a `tracks.mp3_url` column filled at upload and by the backfill cron. Dropped: the cron runs once a day on this plan (a WAV-mastered catalogue would stay unbuyable for weeks), a revert of a track version changes `audio_url` and would leave a stale MP3 on the row, and migration numbers 136–139 are already claimed by other branches. Instead the derivative's KEY is derived from the track id and a hash of `audio_url` (`mp3DeliverableKey`), so existence of the key is the whole state and a replaced master can never be served an old MP3. `lib/audio/mp3-deliverable.ts` is the pure orchestration with injected dependencies (every branch tested with fakes); `mp3-deliverable.server.ts` wires R2 + ffmpeg. `convert.ts#makeDeliveryMp3Buffer` is a 320 kbps stereo 44.1 kHz libmp3lame pass over the whole master (the 96 kbps 75 s public preview is a different thing and untouched).
- `/api/store/delivery`: offers `mp3` for a tier that includes it on a transcodable non-MP3 master.
- `/api/store/download-file?format=mp3`: serves the stored derivative, making it first if needed; if it was made but could not be stored the bytes are served directly; if it cannot be made, 503 + `Retry-After`, audit `file-missing`, one deduped `fulfillment_alert` to the producer. It never falls back to the master. `format=wav` is still refused to an MP3-only tier.
- Upload processing makes it eagerly from the master already in memory (non-fatal). `next.config.ts` traces ffmpeg into `/api/store/download-file`; the route has `maxDuration = 120`.
- Side effect, intended: exclusive and bundle tiers include MP3, so `format=mp3` now returns a real MP3 for them too (it used to return the WAV master named `.wav`).

Tests: `mp3-deliverable.test.ts` (rules, key, reuse, create, store-failure, no-storage, cannot-make → null, upload-time), `convert-delivery.test.ts` (REAL ffmpeg over a generated WAV: valid stereo MP3, whole length, not a clip), route tests for delivery and download-file, and `mp3-integration.test.ts` — the real route, real `ensureTrackMp3` and real ffmpeg over a WAV on disk, DB stubbed: a lease receives a genuine MP3 and the WAV is refused (fails on the old routes).

Not verified: ffmpeg actually running inside the Vercel function for `/api/store/download-file`. It is traced the same way as the upload routes, whose earlier "never traced" failure is documented in `lib/audio/preview-clip.ts`, and `/api/audio/diagnostics` reports it; but I could not run on Vercel. If it does not run there, the buyer sees "being prepared" and the producer is alerted, and the eager upload-time path is the fallback for new tracks. 

Follow-up (same PR): the producer-visible "MP3 ready" indicator.

The drawer's new **Delivery** section (`TrackDeliverySection`, after Linked) shows a pill — MP3 ready (mint) for an MP3 master or a stored derivative, "MP3 not made yet" for a convertible master with none, "No MP3 possible" for an unconvertible file, "No audio" — plus one sentence of explanation, and **Make MP3 now** for the pending case. `lib/audio/mp3-status.ts#mp3Status` is the single mapping (pure, tested; `derivativeExists` of null — unchecked — is never reported as ready). `GET /api/tracks/[id]/mp3` returns it (one storage lookup for the key `mp3DeliverableKey` names); `POST` runs the same `ensureTrackMp3` a buyer's first download would, answering 503 (not a false ready) if it cannot be made or stored and 409 when there is nothing to make. Both are owner-gated through `requireRowOwnership` and re-read the row with the owner filter, since the service client bypasses RLS; failures return fixed text, never internals. ffmpeg is traced into the new route in `next.config.ts`.

**Per track, not on list rows — deliberately.** No column holds this state (that was the point of the no-migration design), so a list badge means one R2 lookup per visible row; a 300-row library would fire 300 requests to answer a question the producer asks about one track. If a list-level signal is wanted, the honest cheap one is static ("master is not an MP3") with no claim about whether the derivative exists.

The section re-checks when `audio_url` changes (a version revert swaps the master, and the old derivative key no longer applies) and renders nothing in local mode (501). A failed check says "Could not check the MP3" with Retry rather than guessing.

Tests: `mp3-status.test.ts`, route tests (signed out 401 / another producer's track 403 / missing 404 each read nothing; owner filter asserted; status; make success; 503 cannot make; 503 not stored; 409; no internal leak), `TrackDeliverySection.test.tsx` (ready, pending → make → ready, make fails, check fails + Retry, 501 hides, re-check on master change), and `e2e/track-delivery.spec.ts` in the real drawer at 1280 and 390 px (the library has no All tracks toggle on phones; the spec handles both).

Follow-up (same PR): deleting superseded MP3s.

**Where orphans come from.** The derivative's key hashes `audio_url`, so a changed master leaves the old MP3 behind. `audio_url` is written in exactly one place — the version-revert route — and a track delete is a bare DB delete. The MP3 feature has not reached production, so there is no existing backlog to sweep; three hooks cover the lifecycle:
1. **A new derivative is stored** (`EnsureMp3Deps.prune`): every other `deliverables/<track>-*.mp3` is superseded.
2. **A version revert** (`revert/route.ts`): prune everything except the key for the restored master (kept if it was already made).
3. **A track delete** (`[id]/route.ts` DELETE, after ownership is proven and the row is gone): remove all of them. Masters, previews and peaks are not touched; they were never deleted on track delete and that is a wider storage-GC question this does not take on.

**The selection is the safety boundary.** `supersededDeliverableKeys` returns a key only if it matches exactly `deliverables/<this track's uuid>-<12 hex>.mp3` and is not the current key; the track id must itself be a uuid before it is interpolated into the pattern. The adversarial test feeds it a master, another track's derivative, wrong extensions, `..` traversal, the bare prefix and an empty string and expects nothing back. `listPrivateKeys` (paginated) and `deletePrivateKeys` (batches of 1000, throws on a per-object S3 error) only touch the private bucket. Pruning is best-effort and never throws: a failed cleanup must not fail the download, revert or delete that triggered it; without R2 (local dev) it is a no-op.

**Known small race, accepted.** A request that read the track before a revert can store the OLD master's key after the revert and prune the NEW one; the next request regenerates it. Nothing is served stale (the key is derived from the master it was made from).

Tests: pure selection (adversarial), prune with fakes, ensure prunes only on a NEW derivative (not on exists / MP3 master / unstored; a failing prune doesn't lose the result), a lifecycle test over an in-memory object store (one MP3 per track through a master change, another track's untouched, delete removes only that track's, masters and stems intact), `private-keys.test.ts` (pagination, 1000-batching, error surfaced), and route tests for revert and DELETE (prune on success with the right arguments; none on a failed revert or a track the caller does not own) — the two hook tests fail without the hooks.

Not verified: against real R2 (ListObjectsV2 / DeleteObjects). The S3 client is exercised with its `send` spied, so command shapes are asserted but not accepted by a live bucket; the token needs `s3:ListBucket` and `s3:DeleteObject` on the private bucket, which the upload and delete helpers already imply for delete but list is new.

Follow-up (same PR): `charge.dispute.closed`.

**The gap.** `charge.dispute.created` revokes access immediately (status `disputed`, `download_unlocked = false`, bundle link expired), and nothing ever undid it: a buyer whose dispute the producer WON — they paid, the bank sided with the seller — stayed locked out of files they own, until the producer hand-edited the database.

**The rule** (`lib/store/dispute-rule.ts`, pure and tested). `won` and `warning_closed` restore; `lost` and `charge_refunded` stay revoked; anything else (an open status in a "closed" event, or a status Stripe adds later) does nothing — leaving access revoked is recoverable, restoring files on a sale we cannot classify is not.

**The handler** (`/api/stripe/webhook`, new case):
- **Track licenses:** `UPDATE … SET status='paid', download_unlocked=true WHERE stripe_payment_intent = … AND status = 'disputed'`. The status guard is the protection against a later full refund (which moved the row to `refunded`) being reversed. `needs_refund_review` is untouched, so a double-sold exclusive stays held after a won dispute.
- **Bundles:** no status column, and both a refund and a dispute revoke by setting `expires_at = now()`, so the row cannot say which. Before un-expiring (`expires_at = null`, by payment intent and by checkout session, only rows currently expired) it retrieves the charge from Stripe: refunded, or Stripe unreachable → left revoked and logged. Setting null is a faithful undo because the webhook never writes `expires_at` at creation.
- Notifies the producer: "Dispute won", "Dispute inquiry closed", or "Dispute lost" with whether downloads were restored; silent for `charge_refunded` (the refund event already notified). Bundle sales are now covered too (the created-notification only looked at `license_purchases`; the closed one falls back to `project_access_links`).
- Every write is conditional, so a redelivered event is a no-op.

**Required prod config:** the Stripe webhook endpoint must also be subscribed to `charge.dispute.closed` (Dashboard → Developers → Webhooks), or this never fires. `/api/stripe/diagnostics` now lists it as a required event and reports it missing.

Tests: `dispute-rule.test.ts`; webhook cases for won (the WHERE clause asserted, not just the payload), warning_closed, lost, charge_refunded, unrecognised/absent statuses, no payment intent, bundle un-expire (both lookups, only-expired filter), bundle left revoked on a refunded charge and on a Stripe failure, "could not restore" wording, and idempotence. The restore cases fail on the old handler. The test harness now records the filters applied to each write so WHERE clauses can be asserted.

Not verified against a real Stripe dispute: the event shape (`status`, `payment_intent`, `charge` on the dispute object) is from Stripe's documented Dispute object, and the tests construct it, not capture it. A Stripe CLI `stripe trigger charge.dispute.closed` against a test-mode endpoint would confirm.

## 2026-10-02 - Buyer "My beats" workspace on /store/account/me (BUYER-01)

Asked for: an artist/rapper-personalised buyer workspace reusing the Library's philosophy for owned and requested beats; acceptance "filter, sort, play and create project". Decisions taken with the owner: **create project = a buyer playlist**, **requested = offers only**, **personalised = derived from ownership**. No migration.

**Reproduced** (stubbed APIs, 1280 and 390 px): the page listed purchases as one text line per order, favourites and history as links, and had no Play, no filter or sort, and no way to group beats except an empty-playlist name field. Offers (`buyer_offers`, mig 068) were never readable by the buyer. First wrong layer: the read model, not any write path.

Changes:
- `lib/store/buyer-workspace.ts` (pure, Vitest): merge purchases + bought-bundle tracks + offers into one row per beat. Owned beats win over requested; a revoked purchase owns nothing; metadata shows only for a listed or owned beat (a delisted, merely requested beat keeps the title the offer stored); built field by field, so no media URL can ride along. `filterBuyerBeats` / `sortBuyerBeats`, `ownedSound` + `describeOwnedSound` (the personalisation), `projectTrackIds`, `beatToPlayerTrack` (always the PUBLIC preview route, never a master).
- `lib/store/buyer-beats.ts`: the queries. Reuses `loadBuyerPurchases`, so the buyer's orders and "My beats" cannot disagree on ownership.
- `/api/store/me`: `GET ?view=beats` (a separate view so the wishlist sync that reads this route on every store navigation does not pay for it); `create_playlist` accepts `track_ids` (≤50, all checked before anything is written, rolled back if the rows fail); `add_to_playlist` now accepts a beat the buyer paid for even when it is delisted. Every read and write is keyed on the email the session/token proved, never the body.
- `components/store/BuyerBeatsWorkspace` on `/store/account/me`.

Tests: `buyer-workspace.test.ts`, `api/store/me/workspace.test.ts` (in-memory PostgREST stand-in that really filters: cross-buyer, token == session, revoked, expired bundle, no leak of media/private fields/offer messages, all-or-nothing project create, owned-but-delisted add), `BuyerBeatsWorkspace.test.tsx` (jsdom), `e2e/buyer-workspace.spec.ts` (1280 + 390; APIs stubbed).

Not changed: a delisted owned beat cannot play here (the public preview route serves listed / featured-bundle beats only); the delivery page plays it. Offers are matched on the lowercased email the offer form stored, which is unverified at write time, so a buyer sees offers made under their address by anyone. The playlist section is still headed "My playlists".

## 2026-10-02 - My beats follow-ups: owners can play a sold exclusive, offers can't be planted, "Projects", two 401s (BUYER-02)

Built on the open BUYER-01 branch (PR #62). Four reported items.

**1. A sold exclusive could not play in My beats.** Reproduced from the code path, then pinned with a route test over an in-memory PostgREST: an exclusive sale delists the track, `canStreamPublicly` (listed or featured-bundle only) said no, so `/api/store/preview/[id]` 404'd for the one person who paid, and `playable` was `store_listed === true`. Fix: `lib/store/owned-preview-access.ts#sessionOwnsTrack` is a second gate both the preview and peaks routes consult only AFTER the public one says no — Supabase session → `sessionBuyerEmail` → `loadBuyerOwnedTrackIds` (refunded / disputed / expired-bundle own nothing), and the track must still belong to the producer. It widens who may stream, not what: the source is still `publicPreviewSource` (never `r2://`, never `wav_url`). Owned responses are `private, no-store` + `Vary: Cookie` (and drop the peaks wildcard CORS header); the anonymous/listed path and its cache headers are byte-identical. `/api/store` is already on the api-gate allowlist, so a signed-in buyer is not 403'd (pinned in `api-gate.test.ts`). `BuyerBeat.playable` = listed or owned; new `BuyerBeat.listed` decides whether the title links to `/store/[id]`, which 404s for a delisted beat — `playable` had been doing both jobs. Cost: an owned-path request is one session read plus the purchase queries (`loadBuyerOwnedTrackIds`), once per Range request; fine for a 75 s clip, worth a short-lived cache if it ever shows.

**2. Offers were matched on an unverified email.** `POST /api/store/offer` stored the body's `buyer_email`; `loadBuyerBeats` shows a signed-in buyer every offer under their address, so typing a victim's address planted a price/status/title in their My beats. Smallest option that stops it needs one bit of state the table doesn't have, so it is a migration: **139** `buyer_offers.buyer_email_verified boolean NOT NULL DEFAULT false` (136–138 are claimed by `origin/label-os/*`, so 139 avoids a numbering collision; the MIGRATIONS ledger, verify.sql and pending.sql are updated). With a session the route uses the session's email and ignores the body (stored verified); anonymous offers still work and still reach the producer (notification says "(unverified)") but are stored unverified; My beats reads verified only. Before 139: the insert retries without the column and My beats shows no offers (fail closed — showing them would reopen the hole). Existing rows default to unverified, so they leave buyers' My beats and stay on /sales. The offer modal tells an anonymous buyer to sign in first. Test (`offer/planting.test.ts`) wires the REAL offer route to the REAL `/api/store/me?view=beats` over one database: planted anonymous offer, signed-in attacker naming the victim, the victim's own offer, planted-beside-real, and the pre-139 path. It fails on the old code.

**3. "My playlists" → "Projects".** `/store/account/me` heading, placeholder, empty state, delete confirmation, toasts and aria-labels; the BuyerBeatsWorkspace toast; AGENTS.md. Also the legacy `/store/account/[token]` page and the storefront's "Add to project" menu (trigger label, "Your projects", "New project with this beat", toasts, default name "My project"), because the same list shows under two names otherwise. Table, `/api/store/me` action names and the component file names keep "playlist". Not renamed: the producer's playlists (`/store/playlists/[id]`, featured playlists), which are a different thing.

**4. The two 401s on /store/account/me are a real defect, not a stub artifact.** Reproduced with a Playwright script logging every response >= 400 under the e2e's stubbed session: `GET /api/tags/colors` and `GET /api/profile`, both `fetch`, both from the page itself. Cause: `BuyerBeatsWorkspace` / `BuyerLibraryTile` draw artwork through `ArtworkFallback`, whose `useTagColors` / `useBrandArtwork` read "no theme provider" as "I am the dashboard" and call those producer-only endpoints. `StoreLayoutClient` wraps only the player and cart in a provider, and the account pages had none (the token page has had the same bug since the tile was added). In production the calls are 401 signed out and 403 from the producer gate in `src/proxy.ts` for a signed-in buyer — the stub only changes which status the server answers with (`getUser()` can't reach stub.supabase.co). Fix: `src/app/store/account/layout.tsx` wraps its children in `PublicArtworkThemeProvider` (one cached call to the public `/api/store/theme`). Tests: `account/layout.test.tsx` (hooks call neither endpoint inside it, do outside it) and the e2e now collects failed `/api/*` responses and asserts none — it fails with `401 /api/profile`, `401 /api/tags/colors` when the layout is reverted. Probed `/store/orders`, `/store/type/*`, `/store/privacy`, `/store/account`: no failing API calls.

Also: `lib/ui/type-scale.test.ts` was red on the BUYER-01 head (four `text-[12px]` in BuyerBeatsWorkspace); changed to the agreed 11px.

Verification: `tsc --noEmit` clean; `vitest run` 348 files / 3414 tests; eslint clean on changed files; `next build` with the CI stub env + `check-store-dynamic`; `e2e/buyer-workspace.spec.ts` 8/8 at 1280 and 390 against `next dev -p 3457` with stub Supabase env. Not run: a real database or R2 (no preview bytes were streamed from a bucket), the `artist-workspace` real-db suite.

## 2026-10-02 - Play a beat from the buyer account (BUYER-04)

Reported: a buyer should be able to play an owned or requested beat from their account.

**Reproduced by code trace** (no live Supabase in the session; browser run against a stubbed Supabase + stubbed data endpoints): signed in, `/store/account/me`. Every beat in Recently played, Favorites and the playlists was a `<Link>` to `/store/<id>`, and the purchased beats were text. Nothing on the page called `usePlayer`, although `StoreLayoutClient` already mounts the global `PlayerBar` there. Refresh, sign-out and viewport made no difference.

**Root cause, two layers.** (1) The library payload is metadata only and no account component drove the player. (2) The only public audio route, `/api/store/preview/[id]`, serves a beat only if the store lists it or a featured bundle holds it; a bought exclusive is delisted on sale, so the beat the buyer paid most for would have played nothing even with a button.

Changes (no schema change):
- `lib/store/buyer-playback.ts` — summary -> player `Track` and queue (unavailable rows skipped, a beat once). Source is the buyer route below, never `preview_url` / `wav_url` / a master.
- `GET /api/store/me/preview/[id]` — token or session identity (`lib/store/buyer-identity.ts`, extracted from `/api/store/me` so both resolve the same canonical email). Streams the SAME public preview clip. Allowed when the buyer owns the beat (`lib/store/buyer-ownership.ts`: an active license with `download_unlocked !== false`, or an unexpired bundle containing it) or the public route would serve it; otherwise 404. `cache-control: private`.
- `/store/account/me` — play/pause on library tiles, playlist rows and each purchased beat, through the existing `usePlayer` / `PlayerBar`. The button is a sibling of the tile's link, never inside it. A revoked purchase offers no play. Pressing the playing beat pauses it; pressing another replaces the queue with the list it was pressed in.
- `loadBuyerPurchases` items now carry cover / type / bpm / key / scale / duration (same `tracks` read, no extra query) so a purchased beat has a length in the bar.

Tests: `buyer-playback.test.ts`; `api/store/me/preview/[id]/route.test.ts` (no identity, malformed id, owned-and-delisted, bundle, not-owned, refunded, expired bundle, listed, no-preview-never-master, email keying); `account/me/page.test.tsx` (real page + real player store; 6 of 7 fail on the old page); `e2e/buyer-account-playback.spec.ts` at 1280 and 390 (audio element plays, request goes to the buyer route as `session=1`, one audible element, pause, keyboard).

Not changed: playing from the account does not write `buyer_listening_history` (`log_play` 404s a delisted beat, so an owned exclusive would never log); the legacy `/store/account/[token]` page has no playback; project-bundle rows still open the delivery page, which has Play all.

## 2026-10-02 - BUYER-04 follow-ups (stacks on #60)

Four small items left over from "Play a beat from the buyer account".

- **Owned plays are logged.** `/api/store/me` `log_play` accepts a beat that is store-listed OR owned (`buyerOwnsTrack`), so an owned exclusive, delisted on sale, can enter `buyer_listening_history`. An unowned, unlisted beat still 404s. `set_favorite` and `add_to_playlist` keep the `store_listed` gate on purpose: favouriting or playlisting a delisted beat is not what this was for, and a test pins that ownership does not loosen them. The account page logs when a *different* beat starts (not on pause/resume, not on Next inside the queue), and is the only writer there — the store grid logs through `trackStoreEvent`, which these pages never call, so nothing double-counts.
- **Legacy `/store/account/[token]` plays.** `hooks/useBuyerPlayback(identityQuery)` replaces the page-local `useAccountPlayback`; `session=1` on `/me`, `token=<encoded>` here. History, favourites and purchased beats play through the global player (`StoreLayoutClient` hides the bar only on checkout/download, so it is mounted at this path); revoked purchases offer no play. `logPlay(trackId, identityQuery?)` takes the page's identity: without it the session marker outranks the token and a play could land in another account's library. Not added: playlist track lists (that page only ever listed playlist names).
- **Bundle rows.** Their button read "Open" with a download icon, though the page it opens leads with Play all. Now "Open to listen" with a play icon, on both account pages. No inline bundle playback.
- **Lint.** Unused `err` in `/api/store/promo` removed (optional catch binding).

Tests: `me/route.test.ts` (owned+delisted logs, unowned+unlisted 404, listed skips the ownership lookup, ownership does not loosen favourite/playlist); `account/me/page.test.tsx` and new `account/[token]/page.test.tsx` (log once per start, none on pause/resume, token identity wins over a session marker, revoked offers no play, bundle label); `e2e/buyer-account-playback.spec.ts` gains the token-page flow at 1280 and 390.

Known quirk, unchanged: the token page re-encodes `params.token` with `encodeURIComponent`; real tokens are base64url so it is a no-op for them.


## 2026-10-02 - Buyer "My beats" workspace on /store/account/me (BUYER-01)

Asked for: an artist/rapper-personalised buyer workspace reusing the Library's philosophy for owned and requested beats; acceptance "filter, sort, play and create project". Decisions taken with the owner: **create project = a buyer playlist**, **requested = offers only**, **personalised = derived from ownership**. No migration.

**Reproduced** (stubbed APIs, 1280 and 390 px): the page listed purchases as one text line per order, favourites and history as links, and had no Play, no filter or sort, and no way to group beats except an empty-playlist name field. Offers (`buyer_offers`, mig 068) were never readable by the buyer. First wrong layer: the read model, not any write path.

Changes:
- `lib/store/buyer-workspace.ts` (pure, Vitest): merge purchases + bought-bundle tracks + offers into one row per beat. Owned beats win over requested; a revoked purchase owns nothing; metadata shows only for a listed or owned beat (a delisted, merely requested beat keeps the title the offer stored); built field by field, so no media URL can ride along. `filterBuyerBeats` / `sortBuyerBeats`, `ownedSound` + `describeOwnedSound` (the personalisation), `projectTrackIds`, `beatToPlayerTrack` (always the PUBLIC preview route, never a master).
- `lib/store/buyer-beats.ts`: the queries. Reuses `loadBuyerPurchases`, so the buyer's orders and "My beats" cannot disagree on ownership.
- `/api/store/me`: `GET ?view=beats` (a separate view so the wishlist sync that reads this route on every store navigation does not pay for it); `create_playlist` accepts `track_ids` (≤50, all checked before anything is written, rolled back if the rows fail); `add_to_playlist` now accepts a beat the buyer paid for even when it is delisted. Every read and write is keyed on the email the session/token proved, never the body.
- `components/store/BuyerBeatsWorkspace` on `/store/account/me`.

Tests: `buyer-workspace.test.ts`, `api/store/me/workspace.test.ts` (in-memory PostgREST stand-in that really filters: cross-buyer, token == session, revoked, expired bundle, no leak of media/private fields/offer messages, all-or-nothing project create, owned-but-delisted add), `BuyerBeatsWorkspace.test.tsx` (jsdom), `e2e/buyer-workspace.spec.ts` (1280 + 390; APIs stubbed).

Not changed: a delisted owned beat cannot play here (the public preview route serves listed / featured-bundle beats only); the delivery page plays it. Offers are matched on the lowercased email the offer form stored, which is unverified at write time, so a buyer sees offers made under their address by anyone. The playlist section is still headed "My playlists".

Merge note (BUYER-02 ↔ #62/#63/BUYER-04): main gained BUYER-04 (#60), the follow-ups (#63) and #62 (squashed) while this PR was open. #62 as merged already makes an owned, delisted beat playable in My beats and plays it through `/api/store/me/preview/[id]` (session or token), and already carries the e2e cookie-name fix and the 11px fix. Resolved by taking main's behaviour where they overlap and keeping BUYER-02's non-overlapping parts: `BuyerBeat.listed` (the title is not a dead `/store/[id]` link), verified-only offers (mig 139), "Projects" copy, the account layout's theme provider, and the owner fallback on the public preview/peaks routes (now a second path nothing in the UI depends on; two ownership checks, `loadBuyerOwnedTrackIds` and `buyerOwnsTrack`, worth consolidating).

## 2026-10-14 - Label OS phase 2 (LABEL-43..78): orchestrator log

Orchestrator: session_01U1hEgSEMBP1MAk65kDjAcW. Backlog: `docs/bstudio-label-os/23-engineering-backlog-phase-2.md`. Every task PR merges into `claude/happy-bardeen-rnosf3`, never `main`; no migration is applied to Supabase.

- 2026-10-14 23:33 UTC — #125 (docs 21–24) squash-merged into the Label OS branch, `e8ee54ab303691ad131eed7356e83df8894ca6fe`.
- 2026-10-14 23:34 UTC — LABEL-43 (migrations 162–164) started, session_01XomWvrxzd67FGQzax9EyM4. LABEL-45 (migration 168, disjoint files) started in parallel, session_011ULZD1PDrEVrwr2TKj2iDr.
- 2026-10-15 — both children stopped on the weekly usage limit (LABEL-43 before opening its PR; LABEL-45 with PR #127 green). Restarted with send_message on 2026-10-17 08:22 UTC after the reset.
- 2026-10-17 08:23 UTC — **LABEL-45 Done**: #127 squash-merged, `7b899221bd4000d7cd291c04cc881fff51031bcf`. Migration 168 regenerates the six `search_tsv` columns (`_ . - @ /` become spaces, NFKC); query words keep combining marks; search pages past hidden rows (up to 5 extra pages) so scoped members are not starved. Gate: 3 checks green on `a588f63`, scope = search store/route/tests + 168 migration/check/rollback + MIGRATIONS row.
- 2026-10-17 08:23 UTC — LABEL-46 (migration 169) started, session_016m8GmEqNtNDD9vyoWvzEkA, in parallel with LABEL-43.
- 2026-10-17 08:58 UTC — **LABEL-46 Done**: #128 squash-merged, `3451405d7284236229a73c2491c5c2fdc6095429`. Migration 169 adds `org_overview_seen (org_id, user_id)` (own-row read, service-role writes, removed when the member leaves, cascades from the org), backfilled from `user_profiles.last_seen_overview_at`, which stays as the pre-169 fallback. Gate: 3 checks green on `dec9a9f`; real-DB e2e `label-org-activity` 8/8 and `label-org-overview` 4/4 run locally by the child on request.
- 2026-10-17 09:26 UTC — **LABEL-43 Done**: #129 squash-merged, `b7ec46d321911a69564c32d8b340995405b53460`. 162 column-level SELECT on `split_sheets` (note / created_by / circulated_by / document_asset_id unreadable on a member's own JWT); 163 audit `activity_events` rows immutable for every role (only the org-row cascade and the actor's account deletion pass); 164 `org_members` / `user_profiles` reads follow `mayListMember` through two uncorrelated helpers. Gate: 3 checks green on `a8d609d` (after a base merge for 168/169), independent read-only review found no blocking issue, child ran db:local:check and e2e:real-db (156 passed). Its "Found, not fixed" items were added to LABEL-75.
- 2026-10-17 09:26 UTC — LABEL-44 (165–167) started, session_012j7fJ6jDULUKjERyue5MW1; LABEL-47 (170, phase B) started in parallel, session_01WnnJSAeJEwE2UPKBg9gXZS (disjoint surfaces; both depend only on 43).
- 2026-10-17 18:41 UTC — **LABEL-44 Done**: #131 squash-merged, `a45f185733a4dc28425c81f8f2eda0aa414d1aad`. 165 `playlist_tracks` same-owner / same-org trigger; 166 one artist contact per artist-kind org (trigger-kept `org_self_artist` + partial unique index, 409 `ONE_ARTIST`); 167 tracklist lock on non-draft releases + member update compare-and-set (`p_expect`, 409 `MEMBER_CHANGED`) + `labelos_release_item_update` so every tracklist write locks the release before the item. The independent review found a deadlock (item PATCH vs reorder/remove) in the first head; fixed in `2fd5974` (release locked first, 40P01/40001 → 409). Gate: 3 checks green on `2fd5974`. Both children hit the five-hour limit twice today (restarted 13:22 and 18:22). Readiness-vs-claim window and the stale-cache fallback were added to LABEL-73.
- **Phase A (LABEL-43..46) complete.**
- PR #130 (another session, `session_01LD1pc25B2tmqHwzKLSmbKQ`, self-serve "choose your account type at sign-up" + migration 189) is not part of the backlog; left unmerged pending the owner's decision (self-serve vs licensed-only).
- 2026-10-17 18:55 UTC — status PR #126 squash-merged, `2db2106a118ebbf33928bd3176666b9ca61b5882`.
- 2026-10-17 19:26 UTC — **LABEL-47 Done**: #132 squash-merged, `e03a073ebf996649ae268011c11ade7b8182d634`. Migration 170: `platform_admins` (operator list, no API write path; the owner adds themself by SQL at final merge) and `org_entitlements` (licence per licensee; no row = everything the face allows); `has_org_cap` and `labelos_accept_invitation` redefined (module check for `contracts.read` / `finance.read`, owner invitations only from an operator, seat cap under a lock). Faces: independent = kind `artist`, label = kind `label`. Console `/platform` + `/api/platform/*`, 404 for everyone but an operator. Gate: 3 checks green on `2813bc8` (after a base merge for #126); independent read-only review found nothing blocking; its two small findings fixed before merge (unlist still allowed after the store module is withdrawn; a wrong policy comment). Cap races and the 154 connection-accept cap bypass were added to LABEL-73. Four product questions (seat counting, artist cap, face ceilings, licence-change feed line) are open for the owner in #132.
- 2026-10-17 19:26 UTC — LABEL-49 (migration 171) started before LABEL-48, session_01Aj5ecD2rnQ5pVQCtWZaq45: the wizard's Departments step needs 49's functions, and 49 does not wait on the #130 decision.
- 2026-10-17 23:22 UTC — status PR #133 merged (`b237890`). LABEL-49's child hit the five-hour limit after 5 minutes; restarted.
- 2026-10-17 23:30 UTC — **Owner rules:** sessions already on Opus stay on Opus; every new child session runs on Sonnet 5.5. Every PR is verified in a running app before merge: a fresh local stack with all migrations (Label OS on), and the Vercel preview (the orchestrator checks it with the automation bypass secret; the preview uses the production database, so Label OS pages must 404/degrade, never 500).
- 2026-10-17 23:42 UTC — **Owner answers on LABEL-47's decisions:** seats as built; the artist cap counts artist-role contacts only (a project link alone is "just a link"); no module barred for either face (faces differ in layout, not functions, later per client); `org.entitlements_changed` in the feed is fine. New owner idea recorded as LABEL-79 (proposed), being planned in PR #135.
- 2026-10-18 11:21 UTC — **LABEL-49 Done**: #134 squash-merged, `e56f4f7f70cf639b47d6d66dc1e9738ec0cf1269`. Migration 171 redefines `has_org_cap` (170's body, new constants only): functions `pr`, `executive`, `artistic_director`, `contracts` and a preset for `finance`; capabilities `finance.write/approve`, `pr.read/write`, `exec.read`, `creative.read/approve`, `contracts.write/sign` (one `contracts.*` namespace, no `contract.*`), each module-gated; a roster artist can hold none (mutation-checked in TS, the SQL mirror and real Postgres). Shared `ActionMenu` now caps its height to the room on its side (`placeMenu`). Gate: 3 checks green on `9c8bac6`; fresh local stack e2e 8/8 (`e2e/label-org-departments.spec.ts`); preview checked by the orchestrator (store/login 200 at 1440 and 390, no app errors, Label OS 404 with the flag off); independent review: nothing blocking. **Note for the final merge:** any member row that already lists the `finance` function gains catalog.read, business.read.internal, finance.write and tasks.write when 171 is applied (the preset was empty before).
- 2026-10-18 11:22 UTC — LABEL-48 put on hold: PR #130 (owner's session) now builds sign-up, org setup and team accounts (doc 25, migrations 189–190), which overlaps LABEL-48 and part of LABEL-50. PR #135's portal-upload migration moved to 191 to avoid #130's 190. LABEL-51 (migration 172) started on Sonnet, session_01XUukitVZqRKtu4UX1W4myN.
- 2026-10-18 11:32 UTC — status PR #136 merged (`3cd175d`). PR #135 (portal uploads) renumbered its migration to 191 (189–190 are #130's).
- 2026-10-18 12:44 UTC — **LABEL-51 Done**: #137 squash-merged, `945f23984cfc458c4d5101455327742a0bde063c`. Owner-only `/o/<slug>/settings/organization` + `GET|PATCH /api/org/[orgId]/settings` for `legal_gate`, `marketing_gate`, `require_signed_master_split`, `attention_*` days and departments on/off within the licence. Migration 172: `labelos_audit_org_settings` (merge under a row lock + `org.settings_changed` audit event in one transaction, service_role only), and `labelos_org_asset_allowed` replaced so "Contracts off" also hides restricted contract / split-sheet files from a member's own JWT. Draft releases show a banner when a gate is skipped. Gate: 3 checks green on `851ad56`; fresh local stack e2e 14/14 (settings + release board); preview checked by the orchestrator (store/login 200 at 1440/390, no app errors, Label OS 404 with the flag off); independent review found nothing blocking, its two findings fixed before merge (the RLS path above; the release page no longer 500s on a failed settings read). `has_org_cap` and the stale-`from` audit item go to LABEL-73/75.
- 2026-10-18 12:44 UTC — LABEL-52 (no migration) started on Sonnet, session_01939RXhTx8r5quF2Efoz9nF. LABEL-48 and LABEL-50 stay on hold for the owner's call on #130.

- 2026-10-19 04:47 UTC — PR #139 (LABEL-52) gated: 3 checks green on `6a40738` and the preview checked by the orchestrator. The independent review found nothing blocking in the five rules but sent back three items: release titles were returned outside the viewer's artist scope; artwork reads fetched the whole object on every board/readiness load; the legal queue kept songs that could only answer 409 `decided_on_release`. Fixed in `69f1e5a`.
- 2026-10-19 — **Owner answers:** PR #130 is the owner's own task (not a replacement for LABEL-48/50), and the orchestrator gates and merges it. LABEL-48 and LABEL-50 are blocked on #130 and build on it. An org created at sign-up keeps every module and option; default limits come later with plans and prices.
- 2026-10-19 04:55 UTC — PR #130 gated. CI green and preview clean (flag off: `/setup`, `/account/password`, `/api/org/setup` 404). The independent security review sent back three gaps, fixed in `0bd1c2e`:
  - the forced password change is now enforced on the server (proxy plus org-access, `labelos_my_password_pending`);
  - a team account cannot create or join another org (409 `team_account`);
  - reset, switch-off and the person's own change revoke sessions (`labelos_revoke_auth_sessions`, inside the audited transaction).
  Also an admin can reset or switch off another admin only when the caller is an owner. **Final-apply note:** confirm `postgres` may DELETE from `auth.sessions` on production.
- 2026-10-19 05:00 UTC — **#140 merged** (`c2b9972`), the owner's LABEL-51 follow-up, no migration. The skip banner also shows on delivered releases, stating only the current setting. Contracts & legal cannot be switched off while legal approval is required (422; Save is blocked with the reason). The contracts e2e includes a member's own-JWT restricted-file read. The release-board test 3 failure seen locally does not reproduce on a fresh stack (a long-lived, piecemeal-restarted dev server); watch test 7 for a cold-compile flake.
- 2026-10-19 05:37 UTC — **LABEL-52 Done**: #139 squash-merged, `cb191e7eedf82d503fd24d308a3cafd4c25b5699` (after merging base `c2b9972`; 3 checks green on `ab6a835`; preview checked). The five rules:
  - `seen` (the gate's `snapshotKey`, handed only to deciders) is required to approve;
  - a non-owner/admin approves only an open request addressed to them;
  - song-level legal approval answers 409 once the song is on a live release, and the queue leaves it out;
  - the artwork must be square, RGB and at least `artwork_min_px` (3000), read from the file head with a ranged read, drafts only;
  - restricted counts are shown only to whole-org staff.
  No migration. The route-only race goes to LABEL-73; small items go to LABEL-74/76.
- 2026-10-19 05:38 UTC — LABEL-53 (migration 173) started on Sonnet, session_01MdzVrfyDLcpCD7bVXTgphD.
- 2026-10-19 06:05 UTC — **#130 merged** (`0f62ce2`), the owner's own task. It adds the account type at sign-up, `/setup` + `POST /api/org/setup` (migration 189 `labelos_setup_org`), team accounts (migration 190 `org_managed_accounts` + its functions; server-side forced password change; team accounts cannot create or join another org; reset and switch-off revoke sessions; only an owner may reset an admin) and the admin centre `/o/<slug>/settings`. Gate: 3 checks green on `87fc28f` (after merging `cb191e7`); preview checked (flag off: `/setup`, `/account/password` and `/api/org/setup` 404); real-db e2e 44/44 reported. 189 and 190 are not applied (final merge, after 170–172). **Final-apply note:** confirm `postgres` may DELETE from `auth.sessions` on production. LABEL-48 starts on top of it.
- 2026-10-19 06:05 UTC — LABEL-48 started on Sonnet, session_01SDgRGH4VkVHresRGGoh7sW. It builds on #130's `/setup` and `labelos_setup_org`; migration 192 may be used only if needed (next free number outside the backlog). LABEL-50 follows it.
- 2026-10-19 10:05 UTC — **Owner decision: Label OS goes live.**
  - Integrate claude/happy-bardeen-rnosf3 into main and merge when green.
  - Apply the migrations to the PRODUCTION database through one SQL-editor bundle.
  - Switch `LABEL_OS_ENABLED` on in production.
  - The producer account (the owner's outlook.com login) must not change.

  The go-live session (session_01N5iuXW7Y4hWLMnH8xmr76n, branch `release/label-os-into-main`) does four things:
  - merges main in;
  - builds `supabase/apply/labelos-go-live.sql` (pending 130–135 and 139_buyer, Label OS 136–172 and 189–190, the producer as platform operator, a verify table);
  - proves it idempotent on a database in the production state, and proves the code safe both before and after the bundle;
  - writes `docs/bstudio-label-os/go-live.md`.

  The phase-2 backlog continues on the Label OS branch.
- 2026-10-19 — **LABEL-48 Done**: #143 squash-merged at the owner's request (`8e6fd7b`).
  - The setup wizard extends #130's `/setup`. Migration 192 replaces 189's `labelos_setup_org` with a 4-argument version that validates settings in SQL (`labelos_validate_org_settings_patch`, shared with 172), and ships with 189.
  - The done screen shows each team login's password once. A retry after a lost response says plainly what was not added.
  - Gate: CI green on `060a962`; the orchestrator checked the preview (flag off: /setup and /api/org/setup 404); independent review found nothing blocking.
- 2026-10-24 13:04 UTC — **LABEL-53 Done**: #142 squash-merged, `09e69a4`.
  - Migration 173 adds the org-only recording metadata columns plus `metadata_updated_at`, the compare-and-set token.
  - `PATCH /api/org/[orgId]/songs/[trackId]/metadata` gates each field by its own capability (ISRC needs `release.write`).
  - `notes` and `master_owner` are omitted for viewers without `catalog.write` or `business.read.internal`, and always for role `artist`.
  - The readiness "no ISRC" blocker links to the editor for `release.write`.
  - The review's false 409 on a second save (Z vs +00:00) was fixed before merge.
  - Follow-ups: no tray editor for org songs; no ISRC uniqueness within an org.
- 2026-10-24 13:05 UTC — **Owner report: sign-out.** Main's `e2c0dd9` (another AI) added a sign-out only to the producer dashboard, so org members (marketing etc.) had none in the org shell, and on main a non-producer lands in the buyer account. The fix (sign-out for every org role, correct landing after sign-in, Playwright journeys) is added to the go-live session's scope.
- 2026-10-24 13:05 UTC — LABEL-54 (migration 174) started, session_01VdMEG5FGhGT7BkditBEft4. LABEL-50 (no migration; 193 if needed) started, session_01J9Cs4e12d1Khurw8sTDw9P. Both on Sonnet.

## 2026-10-18 - PORTAL-UP: contact uploads through the portal link

Owner request from the LABEL-47 decision round. Extends the artist portal (one contact, already has files, password, revocation, sign-in) rather than project shares (anonymous holder, no files). Plan: `docs/portal-contact-uploads.md`; PR #135 into `claude/happy-bardeen-rnosf3`.

- Migration 191 (not applied; 189–190 are #130's): `project_contacts.can_upload`, `project_assets.uploaded_by_contact_id`, same-owner + linked-contact trigger. 172–187 are backlog reservations.
- Routes: `POST /api/portal/[token]/files` (+ `/presign`, opaque upload id, never a storage reference in or out). PATCH link accepts `can_upload` (503 naming 191 before it).
- UI: workspace Uploads switch and password set/remove; portal "Send a file" on the Files tab; "From <contact>" on the project page and workspace Files.
- Notify / NEW / pulse ignore a contact's own uploads for that contact. Erasure deletes them.
- Tests: `uploads.test.ts`, `files/route.test.ts`, local check 191, `e2e/portal-uploads.spec.ts` (3/3 on the local real-DB stack; artist-workspace 1–3 + portal-roles re-run green).
- 2026-10-25 04:50 UTC — **Security: next 16.3.8 → 16.4.3** (GHSA-2464-fhr4-w9xw critical RCE in the image optimizer with SVG, plus GHSA-673q-mjm6-r5xr and GHSA-p3m5-59mp-jv5r). CI's `npm audit --audit-level=critical` step was failing on every PR.
  - #146 merged into main (`81af0d3`, deploys production; production `/store` and `/login` answer 200 afterwards).
  - #147 merged into this branch (`6034329`).
  - `eslint-config-next` stays 16.3.8: 16.4 pulls eslint-plugin-react-hooks 7.1, which reports 138 errors and needs its own code pass. High and moderate audit items remain informational (`npm audit fix` crashes on an npm bug).
  - Gate: 3 checks green on both heads; preview checked on both (`/store` 200, `/library` 307, `/o` and `/api/org` 404 with the flag off).
- 2026-10-25 — PORTAL-UP (#135, migration 191) was merged into this branch by its own session (`96e9d94`). 191 is not applied; it joins the go-live bundle.
- 2026-10-25 04:41 UTC — LABEL-54 opened #148 (migration 174, head `7b2a369`). It chose a lock trigger over a snapshot for party identity once a sheet has left draft. `finance.read` now opens Parties for the payee fields. Role `artist` loses legal data on credits, splits and parties.
- 2026-10-25 — **LABEL-50 Done**: #145 squash-merged (`837ab51`).
  - One Team and roster window (`TeamRosterEditor`) serves setup wizard step 3 and `/o/<slug>/settings/members`. It adds members (invite or team login), roster artists and collaborators.
  - Roster rows: "Invite to sign in" (role `artist`, scoped to the existing contact, no duplicate). Collaborator rows: "Invite to a project".
  - New `GET /api/org/[orgId]/projects` (`share.external`, whole-org viewers only). No migration.
  - Gate: CI green on `5b92a4f`; preview checked; independent review found nothing blocking, and its regression (no login for an existing roster artist) was fixed before merge.
- 2026-10-26 — **LABEL-54 Done**: #148 squash-merged (`f7882dd`), migration 174 (not applied).
  - Party payee data: `tax_id` needs `rights.write` or `finance.read`; `payment_instructions` needs `finance.read` only, so nobody can read them without the finance module (accepted per the spec).
  - A lock trigger freezes a party's display name and linked account once a non-draft sheet names it. Deleting an auth user is still allowed.
  - Editing self-correctable fields or relinking resets "confirmed by the person".
  - Role `artist` loses legal data on credits, splits, parties, party search and readiness reasons (views and RLS).
  - Gate: CI green on `73b39f8`; preview checked; independent review fixes applied before merge.
- 2026-10-25 — LABEL-55 (migration 175) started on Sonnet, session_01B78NKcfVzPhjTMAuMGinJ2, PR #150. The next reserved number is 176 (LABEL-57).
- 2026-10-25 — **Go-live PR #149** (release/label-os-into-main → main) reported.
  - It contains the bundle `supabase/apply/labelos-go-live.sql` (130–173, 189–192), a production-state rehearsal, both-order safety and sign-out for every org role.
  - It is under an independent review. 174+ ship as a second paste.
- 2026-10-25 — **Owner report: library WAV uploads crawl (~20 KB/s) with "Chunk N retrying".**
  - Cause, reproduced locally: `@aws-sdk/client-s3` 3.1022 presigns `UploadPart` URLs with `x-amz-checksum-crc32` + `x-amz-sdk-checksum-algorithm` (default `requestChecksumCalculation: WHEN_SUPPORTED`). R2 rejects each 8 MiB part after it is sent.
  - Fix in progress (session_01AZYEkfBpQvzmvfQKBtdN31, branch `fix/upload-slow` → main): set `WHEN_REQUIRED` on the S3 client.
- Follow-ups noted:
  - `ui/Dropdown` (z-[200]) renders behind `ui/Modal` (`--z-modal` 240).
  - Saved-view credit/split filter clauses still key on `rights.read`, so role `artist` can filter by credited names.
  - eslint-plugin-react-hooks 7.1 needs a code pass.
- 2026-10-26 — **Upload speed fix live** (#152 → main, `801a3b2`). The r2 S3Client now uses `requestChecksumCalculation`/`responseChecksumValidation: 'WHEN_REQUIRED'`. A presign test guards against the checksum params coming back. The tray's retry text shows the real HTTP status / S3 code and whether the upload is direct or proxied. Waiting on the owner's WAV test.
- 2026-10-26 — **Label OS go-live merged into main**: #149, merge commit `584b212`.
  - Gate:
    - CI green on `a18ec79`; preview checked.
    - Independent HARD review: safe to merge; bundle byte-identical to its generator; no write to existing producer rows.
    - Cold rehearsal reported: 63/63 applied twice, fingerprints identical, guard refusals.
  - Production already has `LABEL_OS_ENABLED=true` (`/o` and `/setup` redirect to login and `/api/org` answers 401 after the deploy). The owner still has to run the go-live.md pre-checks and paste `supabase/apply/labelos-go-live.sql` (130–173, 189–192). 174+ ship in a later rebuilt paste.
- 2026-10-26 — **LABEL-55 Done**: #150 squash `99f7c49`, migration 175 (not applied).
  - Adds a New release form, a master chooser (D4-filtered), a per-row master / explicit editor, and release distributor / territories / language.
  - Single-release routes degrade without 175; writes naming the new fields answer 503 naming 175.
  - The metadata approval snapshot includes the new fields.
  - Gate: CI green on `958aca6`; preview checked; independent review fixes M1/M2/L1/L3 applied before merge.
- 2026-10-26 — LABEL-56 started (session_01EsNbV2xZ8ChWsGtjbL7474, no migration) and LABEL-57 started (session_01DCscGqX56BBP54VFWPemjL, migration 176), both on Sonnet. Next reserved: 177 (LABEL-59).
- Follow-ups noted:
  - LABEL-34 export lacks distributor / territories / language.
  - Deliver does not pre-fill the planned distributor.
  - The New-release artist list uses main-role artists only.
  - CI e2e `timeout-minutes` raised 15 → 25 in this status PR: runs take ~12–15 min and were cancelled at the limit (twice on #151, once on #149).
- 2026-10-27 — **CI e2e timeout raised 15 → 25 min**, on this branch (#151, `98e33d1`) and on main (#153, `1064cef`). Runs take about 12–15 min and were cancelled at the limit without a failing test.
- 2026-10-27 — **LABEL-56 decisions (orchestrator):** migration **193** approved, the next free number outside the backlog; next free is now 194. A song whose only releases are drafts stays `working` until a release is DELIVERED, not when its gates turn green, because the gates are derived in TS and cannot be mirrored in SQL. Cancelled releases are ignored. The TS rule and its SQL twin (`labelos_track_is_finished`) carry parity tests. Without 193 the old rule applies; 193 ships in the second paste.
- 2026-10-27 — **LABEL-56 Done**: #156 squash `4f4f642`, migration 193 (not applied; second paste). It adds the delivered-release withdraw (audited, unlists, keeps the record, put-back if the audit fails) and makes cancel draft-only. A song stays `working` until a release is delivered. Gate: CI green on `444df1e`; preview checked; independent review (not blocking); its four items were fixed before merge: a stray `public/uploads` WAV, a truncated test block, the put-back message, and the best-effort `release.store_unlisted` listed as an accepted deviation.
- 2026-10-27 — **LABEL-57 Done**: #154 squash `a852419`, migration 176 (not applied; second paste). It adds the contract model, 14 platform templates and the template editor. Gate: CI green on `3302a30`; preview checked; independent review (not blocking). Fixed before merge:
  - M1: column grants keep `internal_note`, `void_reason`, `created_by` and `voided_by` off API JWTs; a party or roster artist could otherwise read the internal note through RLS. The 176 check proves it.
  - L1: party delete answers 409 when a contract names the party.
  - L2: org contact delete gives the right message for a contract artist.
  - L3: POST answers 503 when 174 is also missing.
- 2026-10-27 — LABEL-58 started (session_019AUhHbkT7VPBpTf7EocUCZ, no migration; reuses pdfkit) and LABEL-71 started (session_019AUhHcTrzenYfjeqYpuTqL, migration 186 as reserved). Both on Sonnet. Next reserved is still 177 (LABEL-59, after 58).
- 2026-10-27 — **LABEL-58 Done**: #158 squash `0bcd988`, no migration. Adds the contract editor, a pdfkit PDF stored as a restricted `contract` asset, and an audited send.
  - Gate: CI green on `0925bab`; preview checked; independent review (not blocking). Fixed before merge:
    - the PDF is filed only in the contract artist's own project;
    - a sent contract always serves its frozen sent copy;
    - `contract.send_failed` is recorded when the send claim is lost;
    - a partially saved PATCH records its event and answers 409;
    - older draft copies are deleted when a new one is filed;
    - GETs answer `schemaReady: false` without 176;
    - the asset PATCH refuses to declassify contract or split-sheet files.
  - `pdfkit` moved to `serverExternalPackages`. This also affects the Stripe webhook's best-effort licence PDF; check a real licence PDF after the next main integration.
- 2026-10-28 — **LABEL-71 Done**: #159 squash `6eea56c`, migration 186 (not applied; second paste). Adds artist consent on store listing: any credited artist's no unlists, and it stays unlisted until that artist says yes; no-store caching on governed releases.
  - Gate: CI green on `8db767b`; preview checked. The independent review was BLOCKING. H1: a `rights.write` member could link a party to their own account, confirm it themself and answer as the artist. The first fix (confirmation-only) still allowed self-confirm. The final rule: a party never answers; only a role-artist scoped member, or an artist org's owner.
  - Accepted deviation: an admin can invite an address they control as role artist (label orgs). Known gap: credited artists in the producer org are unreachable.
- 2026-10-28 — LABEL-59 resumed after the usage limit (#160, migration 177). LABEL-72 started (session_019AUhHf7cB5hZ5AzMkogSjr, no migration reserved; 194 on request). LABEL-60 waits for 59 (both touch contract signing).
- 2026-11-01 — **LABEL-59 Done**: #160 squash `cd0d9d9`, **no migration — 177 is released** (a contract already names its song, so the link is derived). It adds:
  - a contract → draft split sheet pre-fill (drafts only; an existing draft is replaced only on request);
  - drift between a live sheet and a sent or signed contract, derived on read and warned on both pages;
  - `assertCanSign` for LABEL-60.
  - Gate: CI green on `4bce528`; preview checked; independent review (not blocking). Fixed before merge:
    - L1: the contract page's drift covers only sheets the caller can see, so the other sheets' existence is not disclosed (D2);
    - L2: one shared `driftDetailFor` rule for both routes.
  - Also fixes the test helper `pdf-text.ts`, which dropped a final CR byte from a compressed stream. That made `contract-editor.test` fail on some dates; it broke #161's CI on 2026-10-28.
  - Noted for LABEL-60: `canSignContract` accepts a signed master sheet that disagrees with the contract.
- 2026-11-01 — LABEL-72 resumed after the weekly usage limit (#162, no migration). LABEL-60 started at the owner's request (session_019AUhHfrxtwvQbCJYPndU7q, migration 178), branched from LABEL-59 just before it merged. Next reserved: 179 (LABEL-62).
- 2026-11-01 — LABEL-61 started (session_019AUhHecUE3Bs5jsSUugPNK, migration 179): finance schema, permissions and money helpers only. Next reserved: 180 (LABEL-62).
- 2026-11-01 — **LABEL-72 Done**: #162 squash `4592fdf`, no migration.
  - What it adds:
    - teaser listing before the release date, preview clips only;
    - `full` derived from the release date on every read;
    - full playback and listen-only project members stream a 128 kbps MP3 derivative in the private bucket (`orgs/<org>/derivatives/`), never the master;
    - each Range response is capped at 1 MiB;
    - a durable per-IP limiter (120/min) on public full playback.
  - Gate: CI green on `5fe78c0` (one re-run for an `ArInboxView` timing flake outside the PR); preview checked; independent review not blocking.
  - Accepted: a release listed `full` before this change needs a re-list to get its derivative. None exist on production (158 is not applied).
  - Follow-ups (low):
    - `clientIp` trusts the first `x-forwarded-for` entry, which is safe only on Vercel;
    - the limiter caps volume, not scraping;
    - the first-listen cut for external members has no negative cache and no `maxDuration`, and reads the whole master into memory;
    - HEAD spends the limiter;
    - a reversed range gets 416.
- 2026-11-01 — **LABEL-60 Done**: #166 squash `17e770e`, migration 178 (not applied; second paste).
  - What it adds:
    - in-app signatures bound to the SHA-256 of the frozen sent copy's stored bytes;
    - append-only `contract_signatures`;
    - countersign by owner, admin or a `contracts.write` member;
    - external signing links, emailed to the party and never returned to the issuer;
    - a certificate page, supersede, and contract expiry on the calendar feed.
  - Gate: CI green on `a6315c3`; preview checked (`/sign` is 404 with the flag off). The independent review was BLOCKING:
    - H1: a `rights.write` member could link a party to their own account, self-confirm and sign as the artist. Fixed: `parties.user_linked_by` is recorded; signing needs a link made by someone else plus the party's own confirmation; the confirm route refuses the self-linker.
    - M1: the issuer received the raw link token. Fixed: the link is emailed, no token is in any response, and the certificate names the issuer.
    - Also fixed: L1 (void revokes links), L3 (scope in the GET view), L4 (no DELETE of a non-draft contract), L5 (the sent copy is re-hashed before it is served).
    - L2 kept: the drift gate stays in Node; documented.
  - Accepted residual: a member can link a second account they control, because there is no invitation-accept flow for party links yet. Existing party links have no recorded linker and must be re-linked before anyone can sign through them.
- 2026-11-02 — **LABEL-61 Done**: #165 squash `b474c1f`, migration 179 (not applied; second paste).
  - What it adds:
    - eight finance tables with bigint minor units and a currency on every amount;
    - RLS: `finance.read` plus artist scope for staff; role artist reads only their own ISSUED statements;
    - integer money helpers (half-to-even rounding, largest-remainder allocation).
  - Gate: CI green on `cd6f80e` (after merging LABEL-60); preview checked; independent review found no security blocker. Fixed before merge:
    - M1: a user who wrote finance rows could not be deleted; the user columns may now only go to NULL.
    - L1: contact delete has a finance message.
    - L2: payee POST requires `artist_contact_id`, closing a re-point race.
    - L3: int64 bounds on the money helpers.
    - L4: documented that statement visibility follows `member_artist_scopes`.
- 2026-11-01 — LABEL-73 started (session_019AUhHchpteAUmRDWbmX5fx, migration 187).
- 2026-11-02 — LABEL-62 started (session_019AUhHc8KkPccemFofVqZfr, migration 180). Next reserved: 181 (LABEL-63).
- Follow-ups:
  - an invitation-accept flow for party↔account links;
  - `contact-roles` real-DB e2e #3 failing locally (unconfirmed on base);
  - `label-org-departments` e2e flake;
  - LABEL-72 lows (XFF trust, derivative negative cache and `maxDuration`, HEAD spends the limiter).
- 2026-11-02 — **LABEL-73 Done**: #168 squash `2ccf06d`, migration 187 (not applied; second paste).
  - What it adds:
    - one atomic SQL function family (change + audit event in one transaction) for: deliver (G7 + G10, raw `updated_at` fingerprint), import, store list/unlist (LABEL-71 consent re-checked under the lock; LABEL-72 derivatives still cut before the claim), org delete/restore/export and the digest channel;
    - `approval_decide` checks addressee, live release, seen and the latest row;
    - `has_org_cap` subtracts `departments_off`;
    - seat and artist caps enforced under the `org_entitlements` lock, including the 154 connection accept;
    - routes fall back to the previous path only on a missing function (PGRST202 / 42883 naming `labelos_audit_*`);
    - the members route's six-argument fallback is kept (it is only reachable without 167).
  - Gate: CI green on `3c3071d`; preview checked; independent review not blocking. `db:local:check` passed, including the dblink race checks, and the rollback is byte-identical to the previous definitions.
  - Follow-ups (low):
    - the approval "seen" key is computed before the lock;
    - no TS↔SQL parity test for `departments_off`;
    - a store list answering `not_found` does not drop promoted previews;
    - `contacts_artist_cap` 23514 becomes a raw 500 for future writers;
    - the approval tie-break uses id where the plan uses array order.
- 2026-11-02 — LABEL-62 #169: orchestrator decision on royalties. A signed contract's royalty rate REPLACES the split share for that payee (never split × rate); lines whose shares exceed 100% go to review (`terms_exceed_gross`); the remainder is retained by the label. LABEL-65 #170 is in review.
- 2026-11-02 — **LABEL-65 Done**: #170 squash `44bb802`, migration 183 (not applied; second paste).
  - What it adds: release marketing plans (timeline, tasks, budget lines in integer minor units, platform checklist, asset requests to the artist with one recipient), an owner-only "plan required" switch that only counts while the marketing module is present, and plan milestones in the calendar feed.
  - Gate: CI green on `f46424d`; preview checked; independent review found no High. Fixed before merge:
    - M1: plan requirement without the marketing module;
    - L2: one notification recipient;
    - L3: the artist sees how to deliver an ask;
    - L4: all plan events internal.
  - Follow-up: the artist cannot mark an asset as received in-app.
- 2026-11-02 — **LABEL-62 Done**: #169 squash `8302d8a`, migration 180 (not applied; second paste).
  - What it adds: distributor CSV import (idempotent by file bytes), ISRC/UPC matching, allocation, recoupment, and a needs-review queue scoped to the member's artists.
  - Gate: CI green on `31d64ba`; preview checked. The independent review was BLOCKING twice. Fixed before merge:
    - income class per contract type;
    - contract-only payees loaded;
    - the song's artist = the Inbox contact only;
    - the rate goes only to the receiving role (`RATE_TERMS`);
    - a receiver with no payee → `no_payee` review, never retained silently;
    - golden tests fail when their file is missing.
  - **Royalty rule (orchestrator decision; owner may change):** a signed contract's rate REPLACES the split share for the receiving party; shares over 100 % go to review (`terms_exceed_gross`); the remainder is retained by the label.
  - CI change: the Type-check step runs with `NODE_OPTIONS=--max-old-space-size=4096`, because tsc on the branch exceeds node's 2 GB default heap. Main needs the same change at final integration.
- 2026-11-02 — LABEL-66 started (session_019AUhHdgtc1yjaLzBLRhKxP, migration 184). LABEL-63 started (session_019AUhHfmYhmCPwuv3PbWtUU, migration 181). Next reserved: 182 (LABEL-64).
- Follow-up: `ArInboxView.test.tsx` "Escape abandons the note" timing flake (recurring) → LABEL-77.
- 2026-11-02 — **LABEL-66 Done**: #172 squash `a0da509`, migration 184 (not applied; second paste).
  - What it adds: release press kits, press contacts and a public press page by token with an embargo, and PR tasks. No private audio reaches a public route.
  - Gate: CI green on `7f30782`; preview checked; independent review found nothing blocking.
  - Follow-ups (low):
    - a store teaser can reveal what the press embargo hides;
    - the embargo page shows title and artist;
    - ids appear in public JSON;
    - the per-IP photo limit;
    - the token sits in the page path;
    - the link, photo and live-share caps are not atomic.
- 2026-11-02 — LABEL-69 started (session_019AUhHbF14KRc9E5FH2NgNa, no migration). LABEL-68 started (session_019AUhHeNHwgaBP1ijwbN479, PR #176).
  - Orchestrator decision: LABEL-68's migration moves from 185 to **194**, because it redefines 187's approval-decide and release-deliver functions and must sort after 187. Merged migrations are never edited. 185 is released; the next free number outside the backlog is 195.
- 2026-11-02 — LABEL-63 CI: `src/lib/store/filters.test.ts:130` and `marketing/route.test.ts:296` failed once with order swaps (possibly unstable sort ties). Under investigation; LABEL-77 is the home if recurring.
- 2026-11-03 — **LABEL-69 Done**: #175 squash `d3997f3` (no migration).
  - What it adds: invite a collaborator to a project with a role (beatmaker, producer, rapper, feature, engineer); on accept, a credit is proposed for the invitee's own party, which they confirm themselves. "My sessions" on `/shared` groups their projects by org with what is waiting on them: a credit, a split line, a contract.
  - Gate: CI green on `ace0e77`; preview checked; independent review NOT BLOCKING.
  - Follow-ups (low):
    - the compensating revoke is not audited;
    - the collaborator intent is not in the invitation audit payload;
    - a credit withdrawn within 2 minutes can be proposed again;
    - a duplicate-by-name skip is silent;
    - a contract ask may show without an issued signing link;
    - `song_id` is not checked to be a song;
    - storing the intent atomically needs a column (migration 195+);
    - no resend-signing-link action;
    - collaborator statements.
- 2026-11-03 — **LABEL-63 Done**: #174 squash `9dde850`, migration 181 (not applied; second paste).
  - What it adds: statements per payee per period (generate / approve / issue / void, PDF and CSV), payments recorded (never moved), payout CSV, and earnings import void. The artist sees only their own issued statements.
  - Gate: CI green on `c9a0d2b`; preview checked; independent review NOT BLOCKING (totals = allocations − recoupments in SQL, append-only approval, void rules). Fixed before merge: the flaky 181 local check (amount regex vs UUIDs) and period creation probing only 179.
  - Decisions: no "statement issued" notification for now; an import with no period never reaches a statement; an import into a period with an approved or issued statement is refused until it is voided.
  - Follow-ups:
    - the self-approval check is skipped once the generator account is deleted;
    - no carry-forward of a negative net;
    - exports show display names, not legal names.
- 2026-11-03 — LABEL-70 (session_019AUhHdnLXe7mLCoov8wmhq, no migration) and LABEL-64 (session_019AUhHbQckpjX1sMdPkHon5, migration 182) started.
  - LABEL-68's first review was BLOCKING: a creative gate left on after the artistic department was switched off or unlicensed blocked delivery. Fixed with `creativeGateEffective`; re-review pending.
- 2026-11-03 — **LABEL-68 Done**: #176 squash `9d55067`, migration 194 (not applied; second paste).
  - What it adds: a creative workspace reading direction, references, reviews, song stages and releases through the existing scope and D4 rules, and an optional creative approval release gate. The gate is OFF by default and owner-toggled. It is in force only while the artistic department is licensed and on (`creativeGateEffective`).
  - Gate: CI green on `3d86ea0`; preview checked. The independent review was BLOCKING once (H1, fixed); the re-review was NOT BLOCKING.
  - Follow-ups:
    - saved-view filters cannot select the creative gate;
    - the real-db `label-org-departments` 1440 "Approve statements" switch timeout is pre-existing (→ LABEL-77).
- 2026-11-06 — LABEL-77 (session_019AUhHdvXtZepahKVJnTZZ9) started; also asked to root-cause the known flaky tests rather than hide them.
- 2026-11-06 — **LABEL-70 Done**: #178 squash `3ab0215` (no migration).
  - What it adds: one role-view table (`lib/labelos/role-view.ts`, `pageAllowed`) behind the nav, the page guards and the artist-shaped home tiles; a creative-workspace entry for `creative.read` with the artistic department on and licensed; independent-artist orgs no longer get the legal queue.
  - Gate: CI green on `cb7b675`; preview checked; independent review (Sonnet) NOT BLOCKING. Fixed before merge: a dead `/ar` link on the creative workspace, six pages moved onto `pageAllowed` (statements skipped the finance licence; music/releases opened for a producer-kind org), nav "My statements" built from the same rule.
  - Follow-ups: `/o/<slug>/artists` is a client page with no server guard; department staff still land on the label Overview; the org palette has no "My music" jump.
- 2026-11-06 — **LABEL-64 Done**: #180 squash `9aaff9d`, migration 182 (not applied; second paste).
  - What it adds: advances ledger (frozen once referenced), finance overview (per-payee position, per-release income vs cost), period close/reopen under the earnings lock; a closed period is immutable (import void, statement issue and void refuse `period_closed`; 182 redefines 181's three functions, defined by no later migration).
  - Decisions: release cost = `spent` marketing budget lines (LABEL-65) until a general cost table exists; close refused with draft statements or review-waiting lines, payees without a statement only warn.
  - Gate: CI green on `59c18e4`; preview checked; independent review (Sonnet) NOT BLOCKING. Fixed before merge: statement void/issue in a closed period, scoped dashboard readers no longer see spend/committed/margin, a voided statement no longer freezes an advance.
  - Follow-ups: general cost table; income of a song on several releases is "ambiguous"; the dashboard filters after reading the whole org (SQL aggregate at scale).
- 2026-11-06 — LABEL-74 + LABEL-75 started as one PR (session_019AUhHeidKKga8RUEDpPiLK, migration 195). 188 released. Orchestration now runs at most two children, with Sonnet reviews for Medium/High risk only.
- 2026-11-07 — LABEL-74 + LABEL-75 in one PR (#182, migration 195, not applied).
  - LABEL-74: the Slack digest uses `channelContent` (owner/admin reach minus `business.read.internal`, `audio.working`, `rights.read`; no Needs-attention list); sharing a saved view warns that its name is shown to every member; `/o/<slug>/artists` (layout) and `/releases/store` 404 through `pageAllowed`; `ensurePersonalOrg` runs only with `LABEL_OS_ENABLED`; the references cap counts only what the member can read (`referencesAtCap`); `releaseItemTitles` drops hidden songs and renumbers (no "Restricted song" line, no gap).
  - LABEL-75: `org.created` is an audit verb (the prune skips it by verb, so existing rows are kept too); purge cron `maxDuration` 60 with a 45 s budget; `/api/store/releases` list, detail and cover are rate limited per caller; migration 195 = sole-owner `auth.users` delete guard, `split_lines` column grant, `activity_events` TRUNCATE guard, uncorrelated `activity_events_member_read`, `organizations` DELETE only past the 30-day grace.
  - Side effect of the `organizations` guard: 21 local check files that delete an org now first set `deleted_at` 31 days back, and 137's rollback does the same. 155's plan probe names granted `split_lines` columns.
  - Doc drift fixed: `contacts.artist_org_id` is `ON DELETE SET NULL` (it is `label_contact_id` that is RESTRICT); AGENTS.md marks `invites` / `team_members` legacy.
- 2026-11-07 — **LABEL-74 + LABEL-75 Done**: #182 squash `506654b`, migration 195 (not applied; second paste).
  - What it adds: the Slack digest from the artist-visible, non-restricted view; a warning when sharing a saved view's name; `/artists` and `/releases/store` 404 through `pageAllowed`; `ensurePersonalOrg` behind the flag; the references cap counts only readable references; restricted songs dropped from release tracklists. `org.created` is audit-class (195 redefines 170's console function so its event is audit too); purge cron budget; `/api/store/releases/*` rate limited; sole-owner account deletion refused; `split_lines` column grant; `activity_events` TRUNCATE guard; 147's read policy without per-row `has_org_cap`; an `organizations` row is deleted only 30 days after `deleted_at`.
  - Gate: CI green on `ce0e52b`; preview checked; Low risk, no independent review. Fixed before merge: the console-created `org.created` event, purge vs the delete guard's clock (a refusal is "kept, retry tomorrow").
  - Follow-ups: `org.created` rows written before 195 stay non-audit (163 forbids promotion; the prune skips the verb); a new local check that deletes an org must backdate `deleted_at`.
- 2026-11-07 — **LABEL-67 Done**: #184 squash `bee57da`, no migration.
  - What it adds: `/o/<slug>/exec` and `GET /api/org/[orgId]/exec[?format=csv]` for `exec.read` (label org, module `executive`): pipeline by stage, releases by month, blocked releases, approvals waiting, income vs cost, top songs, task load by department, audited CSV (`exec.exported`, written before any byte).
  - Decisions (orchestrator): pipeline counts the songs in the reader's scope, numbers only; money, top songs and task load are whole-org readers only and come back as `withheld` for a scoped reader; label kind only; approvals waiting covers release gates only. Commits 27e50ef and 9f3e913 changed this before merge: counts include every song in the reader's artist scope regardless of audio class (numbers only; titles stay D4-filtered); #184's PR body still describes the superseded `restricted` count.
  - Follow-ups: song-level legal requests stay in the legal queue; a person with several functions counts under one department; UPC-only earnings lines cannot appear in top songs.
- 2026-11-07 — **LABEL-76 Done**: #185 squash `ea51d60`, migration 196 (not applied).
  - What it adds: Overview at 390 px and an aligned 1440 header; org bar with the org name, home link and Sign out; Label OS panels on tokens plus a scoped `de-roche-archive` override layer; no UI-asks-server-refuses 403s; artwork checks (large JPEG headers read further, `no_request` before `seen_required`); the `artwork_min_px` settings field (196 redefines 192's `labelos_validate_org_settings_patch`, 600 to 10000).
  - Decisions: a transparent PNG (alpha) fails the RGB rule; the archive theme is a scoped override layer, not a rewrite of the white-alpha utilities.
  - Gate: CI green and the orchestrator's preview check before merge; the PR body's "first slice" wording is stale, it merged complete.
- 2026-11-07 — **LABEL-77 Done**: #181 squash `5aa1007`, no migration.
  - What it adds: `e2e:real-db` timeouts (expect 25 s, test 90 s) and marker-based discovery of the real-DB specs (58 files); service-key seeds replaced by the real routes where a UI exists; four named flakes root-caused (A&R note Escape race, `ui/Popover` top-edge clamp `fitPanelTop`, equal `created_at` ordering, check regexes); CI e2e states `LABEL_OS_ENABLED: 'false'`.
  - Decisions: producer orgs keep the releases page; org cleanup in e2e is header-gated (`x-e2e-org-cleanup: 1`, service role only) because migration 195 refuses early org deletes; all 20 default specs kept; the real-DB suite is verified in chunks because one dev server degrades late.
  - Follow-ups: no chunked runner; `clickWhenHydrated` uses a React internal key; screenshot churn under `e2e-artifacts/`.
- 2026-11-07 — LABEL-78 docs (#186): `27-phase-2-report.md`, `28-migration-apply-order.md`, roadmap 4b, review groups G11 to G19, CLAUDE.md and AGENTS.md phase-2 text.
- 2026-11-07 — **Migrations 130–196 applied to PRODUCTION** (owner, SQL editor, reported via the orchestrator; two pastes, both 0 errors).
  - Paste 1: main's `supabase/apply/labelos-go-live.sql` (130–135, 136–173, `139_buyer_offer_email_verified`, 189–192, the operator step); its verify table ran.
  - Paste 2: a `scripts/ops/bundle-migrations.sh` bundle from `claude/happy-bardeen-rnosf3`: 174, 175, 176, 178, 186, 179, 180, 181, 182, 183, 184, 187, 193, 194, 195, 196. No verify table exists for that range; "0 errors" is the evidence.
  - Recorded in `supabase/MIGRATIONS.md` (rows 130–196 applied; row 159 added, it was missing), `CLAUDE.md`, doc 27 and doc 28 §0. `pending.sql` untouched. Follow-up: a post-hoc verify table for 174–196.
  - Also in #186: LABEL-67's pipeline counts changed before merge (every song in the reader's artist scope, numbers only); #184's PR body is stale.
- 2026-11-07 — Migrations 198–200 (review fixes G15, G16, G14; branch `fix/migrations-198-200`, NOT applied).
  - 198: a voided earnings import's file can be imported again (partial unique index `WHERE status <> 'void'`; `labelos_earnings_import` looks only at live imports). The imports route imports it fresh; without 198 the unique violation is mapped to 409 `voided_file` naming 198.
  - 199: press share create / revoke are audit class through `labelos_audit_press_share_create` / `_revoke` (change + event in one transaction, hash only); verbs added to `AUDIT_VERBS`; routes use `auditRpc` with the old path as fallback while 199 is unapplied (undone if the event cannot be written).
  - 200: `parties_confirmation_reset` lists `email`, so SQL and TS `clearsConfirmation` agree.
  - 197 left to G12b. `supabase/apply/pending.sql` untouched.
- 2026-11-08 — Migration 201 (review G17, branch `fix/migration-201-consent-audit`, NOT applied).
  - What it adds: `labelos_audit_consent_decide` and `labelos_audit_listing_veto`, so an artist's answer on store listing and the store owner's veto commit WITH their audit events (`listing.consent_decided`, `listing.vetoed`, `listing.veto_lifted`, and `release.store_unlisted` for a no on a listed release) in one transaction. Before, each was change-then-`recordEvent` with a put-back.
  - Routes: the consent PUT and the connected-releases veto PUT call `auditRpc('consentDecide' | 'listingVeto')` and use the old path when `isMissingAuditRpc` (201 unapplied). Deleting promoted public previews (storage) stays in the route, after the commit. `store-consent.ts` rules unchanged (silence is not a no; one no withdraws; re-listing needs that artist's yes, still enforced by 187's `labelos_audit_release_store`).
  - Decision: the artist-org copy of the veto event is now written inside the same function (it was best effort); a lost race on a `no` is followed by an enforce call (`p_from` NULL) so a standing no always ends with the release off the store. 146's check excludes the two new functions from its count.

- 2026-11-09 — Library: Tags facet (status/mood/instruments/own tags, by name; `tag=` in the URL), Select opens All tracks, batch bar **New playlist** / **New project** / add to existing (`AddToCollectionModal`), and **Upload options** (type, state, tags, destination) applied on upload success. No migration; no API change. Tests: tag-filter, collect-selection, upload/preset, FilterBar jsdom.
- 2026-11-11 — Share pages: one store-style track list in all four variants (`ShareTrackList`: row with chips, lazily-mounted waveform, per-row Download; search / filters / sort from 8 tracks, pure in `lib/share/track-list.ts`). `ShareActions` no longer lists every track under "Downloads". Share APIs now return `tags` + `created_at` (no migration). Legacy `/share/[token]` gets per-row download too. Waveform visual untouched (`MiniWaveform` gained optional controlled props; `ShareRowWaveform` is the one swap point).
- 2026-11-11 — **Migrations 197–201 applied to PRODUCTION** (owner, SQL editor; the `3-label-os-migrations-197-200.sql` bundle then `4-label-os-migration-201.sql`, both 0 errors). Ledger rows in `supabase/MIGRATIONS.md`, CLAUDE.md and doc 28 updated. Next free number 202.

- 2026-11-12 — Share pages (final design, #208): `SharePageFrame` + `ShareTrackList` built from the Library's `TrackCard` / `RowWaveform` / `LibraryToolbar` / `FilterBar`; one engine with `ShareTransport` (engine-truth `playing`); `PlayerPill` extracted from `PlayerBar` (kept compatible with #207's Now Playing, `BandScrubber`, `AudioVisualizer`); `GET /api/share/[token]/download-all`; mobile Filters `Drawer`. `Dropdown` / `Popover` now stack at z-260 so a menu opened inside a drawer is not under its scrim. Supersedes the 2026-11-11 `ShareTrackRow` / `ShareRowWaveform` design. Tests: `ShareTrackList.test.tsx`, `ShareSync.test.tsx`, download-all route tests, `e2e/share-options|share-track-list|share-sync`.
- 2026-11-23 — SHARE-09 send preview = outgoing email (no migration). One pure `beatSendEmailInput` (`lib/email/beat-send-input.ts`) feeds the SendBeatModal preview, `/api/email` and the project invite route; the preview differs only in the link (real `/share/…` or `/projects/share/…` shape, placeholder token). The invite route now sends through `buildBeatSendEmail` (its own HTML had a white-on-white button, no greeting, server-locale expiry, no track count). Template gained one optional `accessNote` (commenter / editor); the meta line carries the count and playback ("Full tracks" / "75-second previews"). Producer name = `creator_profiles.display_name`; `GET /api/email` returns the real From + name so the preview header is not a placeholder. A nudge (ids only) reads the pack back owner-filtered (`lib/email/beat-send-context.ts`). Out of scope, left as is: cron `nudge-stale` has its own HTML/subject. Tests: `beat-send-input`, `/api/email` and invite parity (sent HTML equals the preview's except the URL).
- 2026-11-23 — SHARE-05 Edit existing links (branch `claude/share-05-edit-links`, no migration). Both share tables now accept `expires_days` (0 = never), `password` (string sets a bcrypt hash, null clears), `recipient_kind` and `sales_enabled` on PATCH; a token share (`share_links`) also takes `track_ids` (whole new ordered list, deduplicated, never empty = 400, every id through `grantableTrackIds` = 403 otherwise). Project/playlist/track shares keep their target — the form says to edit the collection. **Selling is for client links only** (`resolveSalesRule`, `lib/links/share-link.ts`, the one rule for both routes): leaving `client` clears `sales_enabled` and the response carries the cleared value; `sales_enabled: true` on a non-client link is 400. The two project-share PATCH routes (`/api/shares/[shareId]`, which `/links` calls, and `/api/projects/[id]/shares/[shareId]`) both call `handleProjectSharePatch` (`lib/share/project-share-patch.ts`) so they cannot drift; both PATCH responses answer `password_protected`, never the hash. `/api/links` lists `sales_enabled` (and `recipient_kind` from SHARE-03). The popup's settings moved to `components/links/LinkSettingsForm` (recipient, selling, expiry + password with show/hide and one Save, track list with move / remove / add); recipient, selling and tracks apply at once and roll back with a toast on failure. The token never changes on edit; password and expiry apply on the next request (the share gate re-checks).
- 2026-11-23 — SHARE-06 Track sends, opens and downloads (branch `claude/share-06-link-events`, migration **203 NOT applied**). `share_events` (append-only: owner-only read, service-role INSERT, trigger refuses UPDATE/DELETE except the owner-account cascade) records open / play / download / download_all by share ROW id + the same salted `hashClientIp` as `store_events`. `lib/links/link-activity.ts` (pure: sends, opens = the existing `plays` counter, distinct people, plays, downloads, last activity, a `since` date when the link is older than its first event by over an hour) and `lib/links/share-events.ts` (best-effort recorder, 30-min open dedupe, nothing for the signed-in owner). `GET /api/links/activity` (owner-only, chunked, token→id resolved server-side, `{ schemaReady: false }` before 203). `LinkActivity` strip in the /links popup. Recording calls in the share routes are added after the zip-hardening PR merges; until then nothing writes to `share_events`.

- 2026-11-23 — `/links` filtering (SHARE-03). Facets (status: active / expired / revoked / never opened; kind: track / project / playlist; recipient: client / producer / rapper / friend; options: password / downloads on / downloads off) and `sortShareLinks` (newest default, oldest, most opened, expiring soon, title A–Z) are pure, in `lib/links/share-link.ts`; any-within-group, all-across-groups. View in the URL (`?status=&kind=&to=&opt=&sort=&q=`) via `lib/links/link-filters-url.ts`, unknown values dropped. `components/links/LinkFilterBar` is the toolbar (N of M, Clear all; phones use the bottom `Drawer`). `/api/links` now passes `recipient_kind` through (null when absent), nothing else changed there. Default order is Newest (was most opened) and the "Top" badge marks the most-opened link overall. Out of scope: searching by contact name (needs a query). No migration. Tests: share-link, link-filters-url, LinkFilterBar jsdom, `/api/links` route, `e2e/links-filtering.spec.ts` (stubbed API).

- 2026-11-23 — Waveform model file (`.wave.bin`): the store scrubber's 3-band model is built once on the server and read first by the client; the drawing is untouched. No migration.
  - Format (`lib/visuals/waveform-file.ts`): 16-byte header (`U2CW`, v1, columns/s u16, count u32, the mix peak as float32 in the header's reserved bytes) + `all/low/mid/high` Uint8 (441 columns/s, `buildWaveformModel` unchanged) + a readout block of 512 slices: `db` Int8 (dBFS, -128 = silence) and `hz` Uint16 (0 = no pitch), both from `readoutFromMono` in `lib/audio/peaks.ts`, the same call the `.bands.json` sidecar now makes.
  - Where: `<previewUrl>.wave.bin` in the PUBLIC bucket (local: `public/uploads`), keyed off the 75 s preview clip's own URL; built from that clip (ffmpeg → mono float32, 44.1 kHz: `decodeToMonoFloat32`). Org tracks never get one. Written by `ensureWaveformModelFile` right after the preview in `lib/upload/processing.ts` (best effort, never fails the job) and by `scripts/ops/backfill-waveform-models.mjs` (dry run; `--apply`, `--limit N`; store-listed first; skips existing).
  - Client: `useSpectralPeaks(…, modelFileUrl)` tries the file first (cache source `model-file`, full resolution), 404 / bad magic / short file fall back to the decode. The URL is the preview's own when its host is readable (CDN, local), else the same-origin `GET /api/store/wave/[id]` (same access rule as `/api/store/preview/[id]`). `BandScrubber` reports `data-wave-source="model-file"`. `connect-src` already allows `https:`: no CSP change.
  - Readout note: on the file path the dB readout is the slice RMS (the sidecar's), where the browser decode derived it from peaks; pitch is computed at 44.1 kHz instead of 22.05 kHz.


- 2026-11-23 — **SHARE-04 Unique link generation** (branch `claude/share-04-unique-tokens`, migration 202 NOT applied).
  - Bug: `resolveShareToken` reads one URL token across `share_links`, `project_shares` and `artist_portals`, but UNIQUE was per table, so one token could sit in two tables and resolve the wrong share; a same-table clash was a raw 500.
  - Code: `lib/share/token-mint.ts` (`withFreshToken`, `updateWithFreshToken`, `insertWithFreshToken`) retries up to 3 times on a 23505 whose constraint is exactly one of `share_links_token_key`, `project_shares_token_key`, `artist_portals_token_key`, `share_token_cross_table_unique` (never a substring guess; a 23505 on another constraint such as `artist_portals_contact_key` passes through), then throws "Could not create a link, try again". Used by `/api/share`, the project / track / playlist share POSTs (around `writeWithPlayback`, so the migration-121 fallback still works), `ensurePortal`, and the portal `reissue` UPDATE. URLs are built from the token that was inserted. Portal tokens stay 24 chars; share tokens stay nanoid(12).
  - Migration 202: `share_token_cross_table_guard` trigger on the three tables (insert or update of token), advisory lock per token; raises 23505 with that constraint name. Pre-apply audit: `supabase/apply/editor/202_find_cross_table_token_dupes.sql`. Check: `supabase/local/checks/202_share_token_cross_table_unique.sql` (every table pair, both directions, insert and update).

## 2026-11-23 — Share zip hardening

- `/api/share/[token]/download-all`: 1.5 GiB cap (`SHARE_ZIP_MAX_BYTES`). Sizes come from `sourceSizeBytes` (R2 HeadObject / local stat, unknown = 0); over the cap is 413 before any stream opens. `zipStream` takes `maxBytes` (entries with a known `size` that cannot fit, or arriving after the cap, are skipped and reported through `onSkip`; `exempt` entries such as the README always go in). The track cap stays 200.
- Share/checkout/download route logs carry `tokenRef` (first 8 hex of sha256, `lib/share/token-ref.ts`) instead of the raw token; a source scan fails any `log.*` call under `api/share` or `api/projects/share` with `token` as a key.
- `lib/postgrest-or-update.test.ts` fails any `.or(` in the same chain as `.update(` / `.delete(` (PostgREST rejects `or=` on PATCH/DELETE, #73). No existing violations.
- `ActionMenu` panel `z-[200]` -> `z-[260]`, like Dropdown / Popover.

- 2026-11-24 — LICENSE-01 Remove the license-contract description gap (layout only; no copy, data, API or migration change). The `/store-editor` → License Contract textarea was `rows={20}` + `resize-none`, so an empty (default) template left a 375px blank box under a one-line description at every width. It now sizes to its content (min 160px, max 480px, scrolls past the max, still editable) from the pure `autosizeHeight` (`lib/ui/textarea-autosize.ts`), re-measured on value change (typing, "Use default", a placeholder chip) and when leaving Preview. The tier builder (`LicenseBuilder`), `LicenseSelector`, `TrackLicensePanel` and the `/store/[id]` license cards were checked at 1440 and 390 and have no gap. Tests: `textarea-autosize.test.ts` (clamp maths + a source pin: no fixed `rows` on the contract textarea).


- 2026-11-24 — DASH-03 Calendar busy days (branch `claude/dash-03-calendar-busy-days`, no migration, no API change). Month cells have a FIXED height (`rowHeight(lanes)` in `components/calendar/MonthGrid`): before, a 15-event day stretched its row, then every row, then the card, and at 390 px pills collapsed to "E…". Layout is pure in `lib/calendar/layout.ts` (Vitest): per week, one stable lane per event (start, longer first, id), cap 3 lanes desktop / 1 phone (`laneCap`); a day with events it cannot show gives its last row to a "+K more" pill and hides lanes from there down on that day only (a hidden event counts once per day it covers; a bar is cut into pieces where a day needs the pill). Multi-day events now render as bars from `end_date` (the page ignored it before). The pill opens `ui/Popover` (desktop, `initialFocus`, Escape) or the bottom `Drawer` (phone) listing every event of the day; an event pill opens the same list with that event focused (no event edit/detail screen exists). Phone: a day with one event shows its pill, a busier day shows only "+K". `CalendarView.tsx` is unused dead code, left untouched.
  - Phone follow-up: on a phone each day with events shows ONE total-count chip (dot in the first event's colour, "N events on <date>, open list"); multi-day bars stay; the chip is the day's total, not "+N more".
- 2026-11-24 — **SHARE-08 Detect duplicate sends** (branch `claude/share-08-duplicate-sends`, no migration). Before a send, the producer is told which recipients already have any of the tracks. Rule (pure, `lib/crm/duplicate-sends.ts`): same contact (a typed email resolves to the owner's contact by `normalizeEmail`), an earlier `beat_sends` row inside 90 days whose `track_ids` overlap; a project being sent counts as its CURRENT tracks, and an earlier row whose `share_token` is a project share is widened with that project's current tracks (both directions tested). Outcome of the latest overlapping send: email `opened_at` / `link_clicked_at`, plus opens / plays / downloads from `share_events` when mig 203 exists (`isMissingSchema` degrades to the email stamps; silence is never reported as "not opened"). Read path `POST /api/beat_sends/duplicates` (owner-only, Zod `BeatSendsDuplicatesBodySchema`, ≤ 200 recipients, chunked and paged reads, owner filter on tracks / contacts / projects / share rows, beat_sends read through the owner's contacts). UI `components/crm/DuplicateSendNotice` (+ `useDuplicateSends`) mounted in `SendBeatModal`, which the campaign page also uses: warning only, Send stays the default; **Remove these tracks** (tracks mode; a recipient left with none is skipped) and, for bulk, **Skip recipients who have them**; Undo per row. `planRecipientSend` ignores a choice once the check stops reporting that recipient, so a stale skip cannot drop someone. A trimmed recipient's share and email carry only their tracks. Tests: duplicate-sends, route, DuplicateSendNotice jsdom, `e2e/send-beat-duplicates.spec.ts` (stubbed APIs; `SHARE08_SHOTS` / `SHARE08_W` write review screenshots).

- 2026-11-24 — **DASH-01 Expand Activity** (branch `claude/dash-01-activity`, no migration, no schema change). Producer-side only; Label OS `activity_events` and `/api/org/**` untouched.
  - Taxonomy (pure, `lib/dashboard/activity-taxonomy.ts`): four groups — Music (upload, version, rating), Sales (sale, refund, dispute, offer, delivery issue), Artists (artist reaction / message / request / request closed / portal upload, comment), Sharing (send, opened). One module owns kind → group, icon, tone, wording and link, and the row builders; the route, the slide-over panel and the calendar day panel all use it (the calendar's duplicate icon/colour/href maps are gone).
  - Sources added: `notifications` (only purchase / refund / dispute / buyer_offer / fulfillment_alert, `user_id = me` AND `org_id IS NULL`, falling back when the column is missing), `contact_activity` (`user_id = me`; only artist-written decision_changed, artist_message, artist_request, artist_request_resolved, file_uploaded), `beat_sends.opened_at`. Excluded on purpose: plays, portal opens, downloads, notes, stage changes, "artist notified", and the notification kinds that duplicate `project_comments` / `contact_activity` rows. Missing optional tables read as empty, never 500.
  - Rows name the track / project / person (resolved from the owner's own rows) and link to the real subject (`/contacts/<id>?tab=…`, `/sales`, `/library/<id>`); text is built field by field: no email, token or URL, comments trimmed to 80 chars, message/request bodies never included. "Sent 1 track · status sent" is now "Sent “X” +2 to Nova".
  - Scoping fix: versions, comments and sends were read for every user and filtered in memory; they are now scoped in the query by the owner's own ids (chunked `in`, 100 per request). The `user_id.is.null` arm for legacy ownerless producer tracks / projects is unchanged (test-protected; out of scope).
  - UI: panel chips are groups (hidden at 0 rows, counts, `aria-pressed`), rows grouped under Today / Yesterday / dated headers. Item shape keeps every old field and adds `group`, `tone`, `href`.
  - Tests: `activity-taxonomy.test.ts`, `api/activity/route.test.ts` (other owners never selected, new streams, degradation), `ActivityPanel.test.tsx`, `e2e/activity-groups.spec.ts`.
- 2026-11-24 — **PROFILE-04 Reusable customization protocol** (branch `claude/profile-04-customization-schema`, no migration). `lib/store/customization.ts` is the versioned (v1) document + the one resolver: `parseCustomization({ profile, layout })` (null / older / malformed → today's behaviour) and `resolveCustomization` (appearance, section theme, root style). `lib/store/appearance.ts` keeps its exports as re-exports; `typography.ts` unchanged. The theme type, stock values and a lenient Zod schema live in `lib/store-editor/theme-schema.ts` (`normalizeLayout` reads through it); `/api/profile`'s `store_layout.theme` is sanitized on write by `sanitizeStoreTheme`: present keys with an invalid value (not a colour, out of range, unknown enum) are coerced to the stock value, absent keys stay absent, unknown keys are kept, never a 400. `/store` now resolves through the one resolver. The rule "a theme colour wins only when it differs from the stock theme" is unchanged. Known follow-up (deferred): the track, project, playlist and share-card pages still read `accent_color` only, so a Design accent does not reach them.

- 2026-11-24 — **DASH-02 Improve Home workspace** (branch `claude/dash-02-home`, no migration, no API change). Home = `/library` Browse. (1) `HomeNeedsYou` (components/dashboard) replaces the collapsed `ActionDigestPanel`: rows are visible links; pure `buildHomeAttention` (lib/dashboard/home-attention.ts) decides loading skeleton / items / all clear / could-not-load — "all clear" only when every source loaded cleanly, a failed source is never clear. `SellReadinessPanel` renders inside the same block; digest wording is "2 sales · 1 offer · 1 lead". (2) `PickUpStrip` + pure `pickUpWhereLeftOff` (lib/dashboard/continue.ts): last two played tracks, then most recently updated projects/playlists (archived skipped), from data Home already fetches, on desktop AND phone; the Playlists/Projects rows stay unless the strip shows every one, and the strip links "All projects / All playlists". (3) Hub tiles moved below those blocks. (4) Genre rows are the producer's top three genres (`topGenreRows` / `resolveHomeRows`, same `genre_<slug>` ids); `selectRowTracks` dedupes ONLY across discovery rows (genres, store, top rated) and never thins a row below min(4, its pool); status rows and Recently played are untouched. (5) `EmptyHome`: first-upload prompt for an empty library. Activity panel (DASH-01) untouched.
- 2026-11-25 — **AUDIO-01 One asset model** (branch `claude/audio-01-asset-model`, no migration; 206 stays free). `lib/assets/` is a pure READ model over what already exists — a track's master / WAV / stems and a project's files — adding no storage, table or route. `Asset` carries kind, owner, storage class (`public|private|local`, from the reference's scheme), size, mime, `playable`, a same-origin owner-gated `openUrl` (`/api/audio?src=…` or the project-asset download route) and an `offline` state (`none|saved|stale|unsupported`). `contentKey` is a short one-way hash of the reference (`assetContentKey`); no output ever contains `r2://`, `local://` or a signed URL (`no-private-refs.test.ts` scans output and sources). Project files are built from `ProjectAssetView`, which has no `url`.
  - Offline: same IndexedDB (`antigravity-offline`, no version bump); `OfflineMeta` gains optional `contentKey` / `kind`. A master keeps the bare track id as its key (every old caller unchanged); stems and project files key by asset id (`offlineCacheId`). **Stale needs both keys**; rows saved before this read as current. Eviction already budgets over every row of the store, so the new ids are counted. `useOfflineTrack(id, contentKey)` records the key and reports `isStale`.
  - Wiring: `/offline` tags each row (Track / Stem / Project file); project Files show a Save offline control on audio files (`ProjectFileOffline`, org files untouched); the track drawer has a read-only Files list (`TrackFilesSection`); the Studio's `<audio>` is `OfflineFirstAudio` — resolver only, engine untouched: online src first, swaps to a CURRENT saved copy, ignores a stale one, and falls back to online if the saved blob errors (never silence). One wording source: `lib/assets/availability.ts`.
  - Fixed on the way: `TrackCard`'s Save offline prefixed the page origin onto an `r2://` master (a source nothing could fetch); `OfflineToggle` always passed the raw reference. TrackCard now does too.
  - Left for AUDIO-02 / 03: FLP / project-file metadata and storage rules; opening stored assets in the Studio (no "Open in Studio" link exists); offline for non-audio files. The offline page does not flag stale rows (it has no current file to compare to); stale shows where the file is known (project Files, OfflineToggle, drawer).
- 2026-11-24 — **LICENSE-04 Generate contract from exact license terms** (branch `claude/license-04-exact-contract`, no migration).
  - Gap: the contract could state terms that differ from the purchased tier. Tier rows were coerced, not validated (a NaN / negative / zero limit read as "Unlimited", unknown file types passed through); the empty-template default hardcoded 5,000 streams and "WAV stems on exclusive"; a failed tier read fell back to legacy terms with only a log line; limits and rights were never stored with the sale, so a replay re-read the live (possibly edited) tier.
  - Code: `lib/contracts/license-terms-snapshot.ts` (Zod `TierTermsSchema`, strict, file types = the License Builder's MP3/WAV/FLAC/STEMS/MIDI/PROJECT + AIFF), `lib/contracts/license-contract.ts` (`resolveContractTiers`, `buildLicenseContract`, `scheduleOfTerms`, pure `verifyContractTerms`, `previewContract`). The webhook and the editor preview both call `buildLicenseContract`, so a preview is what a buyer gets.
  - Every contract now ends with a generated **Schedule of Terms** built only from the validated tiers, stating that it governs over any other wording. A blank template uses `TIER_AWARE_TEMPLATE_MD` (`DEFAULT_TEMPLATE_MD` is still exported, unchanged, no longer the fallback). `previewTemplate` moved from `license-template.ts` to `license-contract.ts`.
  - Snapshot: each `line_items` entry gets optional `terms` (validated TierTerms) + `terms_v`, written at purchase; replays use them and do not re-read `licenses`. Older rows, or a line whose tier could not be validated, carry none and resolve live (or, flagged, from the line's recorded terms: `source: 'fallback'`, never "Unlimited"). The template source/sha and contract sha are logged (`contract terms snapshot`).
  - Alerts: fallback tiers and producer wording that contradicts the tier (stream/copy counts, delivered file types, stems, exclusivity) raise one deduped `fulfillment_alert` per purchase (`lib/store/contract-alert.ts`) and an editor warning. Warn-only: the purchase, delivery email and PDF are never blocked. The verifier is wording-based and conservative.
  - PDF: `### ` headings render (the schedule's per-tier titles).

- 2026-11-24 — **LICENSE-03 License-option analysis** (branch `claude/license-03-analysis`, no migration, no route, no AI). `lib/license/analysis.ts` is a pure, deterministic check of tier terms: `analyzeLicenseTiers({ tiers, template })` → findings (code, risk/warn/info, field, message, suggestion), per-tier + set-level lists, a summary and one comparison line per tier. Null rights mean "not specified" and never fire a rule about a right being absent; an empty template is the default contract and gets no credit-wording finding; exclusives are never compared with leases; price thresholds are the exported `CHEAP_LEASE_MAX_USD` / `CHEAP_SYNC_MAX_USD`. Wording is "usually"/"check" and the panel says "Automatic check — not legal advice." `components/store/LicenseAnalysisPanel` is a collapsed block under each expanded tier in `LicenseBuilder`, reading unsaved drafts; the store-editor page passes the saved template. No AI layer by decision (inputs are ~12 closed fields; the repo has only image generation); an optional reword layer is a follow-up. `e2e/license-analysis.spec.ts` covers open / finding / live update.

- 2026-11-25 — **LICENSE-05 Pre-generate a reviewable license contract** (branch `claude/license-05-reviewable-contract`, no migration).
  - Gap: LICENSE-04 built the contract at purchase only, so a producer could not see or download what a tier's contract says before a sale (the template preview was client-only, away from the tier, and hid the Schedule below its scroll), and nothing stopped a pasted generated contract from adding a second, contradicting Schedule of Terms.
  - Code: `GET|POST /api/licenses/[id]/contract-draft` (`lib/contracts/license-draft.ts`: `parseTierRef`, `buildTierDraft`; same `buildLicenseContract` as the webhook, sample buyer/price, dated today). GET is the saved wording (`?format=pdf` = attachment marked DRAFT); POST drafts unsaved wording and writes nothing. Owner-gated with `requireUser` + `licenses.user_id`: another producer's tier is 404; uuid or `lease`/`exclusive` only; 30 requests a minute per user. UI: `LicenseContractDraft` under the LICENSE-03 check in each tier card (conflicts above the text, `max-h-72` own scroll, PDF + "Edit wording"), and a read-only "Schedule of Terms" block under the wording editor.
  - Guarantee that an edit cannot contradict the Schedule: the schedule is only appended by the build; `stripScheduleSection` removes any "Schedule of Terms" section from the FILLED body (so clause tricks and placeholders cannot leave one); `scheduleStart` finds the generated one as the LAST exact heading line (prose mentioning the heading used to be taken for it by `indexOf`); purchase values and tier names are single lines (a buyer name with a newline and a heading used to be able to start a section in the PDF). Table-tested: 11 hostile wordings x 3 tiers, text after the last heading equals `scheduleOfTerms` byte for byte.
  - Save guard: `/api/profile` answers 400 `{ field: 'license_template_md' }` naming the heading when a CHANGED template carries it; a stored template that already has it and comes back UNCHANGED is dropped from the write so the Store Editor's whole-form save still saves the bio and prices (the build strips it at every sale); an unreadable stored profile fails closed. The editor shows the exact line to delete and the page omits only the template from its save.
  - Decisions: no storage and no "reviewed" stamp (the saved wording is the reviewed draft); the draft is the SAVED tier, an unsaved tier edit says so. Follow-up: a "reviewed on date X" record would be migration 206 (not added).


- 2026-11-25 — **AUDIO-02 DAW project files** (branch `claude/audio-02-project-files`, no migration; 206 stays free). A producer's own project can now hold an FL Studio / Ableton / Reaper / Pro Tools / Cubase file (before, `.flp` was 415 — only org projects accepted it). Pure rules in `lib/projects/daw.ts` (extension → app, zip first-entry bundle detection, signature sniff for flp / als / rpp) and `daw-meta.ts` (app, version, BPM from a bounded head; gzip-bomb-safe Ableton read). Upload: signature mismatch is 415 and nothing is stored; on the presigned path the stored object's head is read and a refused one is deleted; a DAW file (or a zipped session) is always `in_portal = false` on upload. `GET …/assets/[assetId]/meta` returns only `{ app, appVersion, bpm }`, owner-gated, no-store. `kind` stays `other` (DB CHECK); the identity is derived. `lib/assets`: new kind `project` (+ `daw`), not playable, offline `unsupported`. UI: the Files row shows the kind ("FL Studio project"), a layers icon and a lazy "v21.2 · 140 BPM" line; the details line wraps instead of truncating. Tests: `daw.test.ts`, `daw-meta.test.ts` (incl. a 200 MB gzip bomb cut at the cap), `api/projects/[id]/assets/daw.test.ts` (upload, register + delete of a refused object, meta shape / 404s), asset-model cases, `ProjectFileDawDetails.test.tsx`, `e2e/project-daw-files.spec.ts`.
  - Limits: parsers verified on synthetic fixtures only; 200 MB cap unchanged (bundle a big session as a zip); org `SESSION_EXT` duplicates the table (follow-up); Studio use of stored assets is AUDIO-03.
- 2026-11-25 — **AUDIO-03 Open stored assets in the Studio** (branch `claude/audio-03-studio-assets`, no migration, no new route; 206 stays free). Before, the Studio only opened Library tracks (`?track=`): a project's audio file, a track's WAV or one stem could not be opened, and nothing saved offline could be opened from `/offline` or with the API unreachable. Now `/studio?asset=<id>` opens an AUDIO-01 asset (`lib/assets/studio.ts`: strict `parseAssetId`, `studioPlayable`, `studioSourceOf`, `studioHref`, `shouldDecodeWaveform`; `studio-resolve.ts`: owner-gated reads, saved-copy fallback). The Studio change is a source-resolution layer, not an engine change: the asset becomes a pseudo-track for the existing playback path, `OfflineFirstAudio` still prefers a current saved copy and falls back online, track-only panels (arrangement, lyrics) are hidden, picking a track replaces it, files over 64 MB skip the waveform decode. Entry points: project Files ⋯ "Open in Studio" (audio only, producer projects only), drawer Files list "Open in Studio" (WAV, stems), `/offline` "Open in Studio" (inside the title cell so the 390 px grid keeps its columns). Tests: `studio.test.ts` / `studio-resolve.test.ts` (id table incl. uppercase / traversal / trailing newline, resolver paths, no stored reference in output), `e2e/studio-assets.spec.ts` (6).
  - Limits: the opened file's `src` is `/api/audio?src=<encoded ref>` for a track WAV or stem (the dashboard's existing owner-gated pattern; a new id-based route would avoid even the encoded ref); the offline-only path is exercised with the API blocked, not a real network cut; an offline-only source has no waveform (no URL to decode); local dev has no Range on project downloads (no change made).

- 2026-11-28 — **U2C Studio × Beatstore, phase 1: store backend** (branch `claude/epic-noether-3wlpic`, migration 206 NOT applied). Brief: `docs/prompts/u2c-studio-integration.md`; Studio repo `philipmadupro-ship-it/BEATMAKING-VISUALS` (its `docs/STORE-INTEGRATION.md` is the plan this implements; its suggested `using (true)` read policy was NOT adopted, the MP4 holds the full audio).
  - Schema: `206_track_visualizers` (owner-only RLS, same-owner trigger, no org recordings), check + rollback, ledger row. 205 is the stem pipeline; 207 is reserved for personal access tokens (phase 2).
  - Code: `lib/visualizers/{rules,storage,view}.ts` (pure key minting under `project-assets/visualizers/<track>/<nonce>.mp4`, `ftyp` signature, size/length limits, field-by-field view that never carries `video_url`), contracts `VisualizerPresignBodySchema` / `VisualizerRegisterBodySchema` (strict; a client names an `upload_id` nonce, never a key or URL). Routes: `POST …/visualizer/presign`, `PUT …/visualizer/upload/[uploadId]` (local dev only, 404 with R2), `GET|POST …/visualizer`, `DELETE …/visualizer/[vizId]`, `GET …/visualizer/[vizId]/video` (owner stream, Range). Register verifies the object exists, is an MP4 and within limits, deletes it otherwise, and registers one object once.
  - Tests: rules/view unit tests, a real-route register test (7 cases), `db:local:check` green incl. the 206 check and rollback.
  - Not done: browser-less auth (plugin / Python need a token, phase 2), Studio-side `?track=` boot mode and **Upload to store** (needs push access to the Studio repo), dashboard page + "Make video", storefront player. The DAW plugin source is in neither repo.

- 2026-11-28 — **U2C Studio × Beatstore, phase 2: tokens + dashboard page** (same branch; 207 NOT applied). Non-browser clients act as the producer through personal access tokens: `207_api_tokens` (hash only, scopes, expiry, soft revoke, no API-role privileges), `lib/auth/api-token.ts` (pure), `lib/visualizers/auth.ts#requireTrackAccess` (cookie OR bearer; a malformed `u2c_` bearer is a 401, never a cookie fallback; re-checks producer, own non-org track, scope, expiry, revocation; 120 req/min per token). All five visualizer routes use it; nothing else accepts a token. Management is cookie-only: `GET|POST /api/settings/tokens`, `DELETE …/[id]`, max 10 active, secret returned once with `no-store`. UI: Settings → Access tokens card; `/visualizer/[trackId]` (list + Range player + upload with length/aspect read from the file + delete; Studio link appears only if `/u2c-studio/index.html` exists); Library row ⋯ → "Make video". Reference clients: `scripts/ops/push-visualizer.py`, `lib/visualizers/client-upload.ts`; contract in `docs/visualizer-api.md`.

- 2026-11-28 — **U2C Studio × Beatstore, phase 4 (part): storefront player** (same branch, no new migration; uses 206's `is_public`). Producer switch: `PATCH /api/tracks/[id]/visualizer/[vizId] { is_public }` (cookie or token) + an "On store" checkbox on each video in `/visualizer/[trackId]`. Public side: `GET /api/store/visualizer/[trackId]` (list) and `…/[vizId]/video` (Range stream), both rate-limited and re-checking per request: switched on, row owned by the track's owner, track `store_listed`, not an org row, owner still the producer (`lib/visualizers/public.ts` pure, `public-store.ts` loader); empty list / 404 otherwise, never a storage reference; cache 60 s so unpublishing/delisting bites within a minute. `components/store/StoreVisualizer` on `/store/[id]` (renders nothing without a video; Reel/Wide switch; muted loop; no autoplay under reduced motion). CSP already allows same-origin `media-src`. Tests: pure rules (4), public routes (12). Screenshots of the work: `docs/progress/`.

- 2026-11-28 — **U2C Studio × Beatstore, phase 5: cloud rendering** (same branch; 208 NOT applied; 207 amended before being applied to add the `visualizer:render` scope). The native renderer cannot run on Vercel, so the store holds a queue and a separate worker renders. Schema: `208_visualizer_render_jobs` + atomic `visualizer_claim_render_job` (oldest job of ONE producer, SKIP LOCKED, stale heartbeat re-handed, 3 attempts then failed), checked on a throwaway Postgres incl. claim order, owner scoping, stale/exhausted, canceled, role privileges. Auth: `lib/visualizers/auth.ts` now has `authenticateToken(header, scope)` shared by `requireTrackAccess` (write) and `requireRenderWorker` (render, no cookie path). Producer routes `POST|GET /api/tracks/[id]/visualizer/render`, `DELETE …/render/[jobId]`; worker routes `/api/render/{claim,jobs/[id]/{audio,heartbeat,complete,fail}}`, each scoped to the token owner's RUNNING job (the audio route is the only place a worker reads a private master; org rows refused). A worker uploads through the existing presign/register with source `server-render`; complete ties the video to the job only if it is that job's track and owner. Worker: `scripts/render-worker/worker.ts` (erasable TS, Node 22 `--experimental-strip-types`, reuses `client-upload.ts`; heartbeats, cancel-aware, reports a fixed safe reason, cleans its temp dir), Dockerfile + README (NOT built here: no Docker in the sandbox). UI: "Render in the cloud" panel on `/visualizer/[trackId]` (look / stage / format / length, live job list, cancel, refreshes when a job finishes) and a "Render worker" preset on Settings → Access tokens. `tsconfig` gains `allowImportingTsExtensions` (noEmit already) so the worker's `.ts` import type-checks. Verified for real: the actual BEATMAKING-VISUALS renderer (synthetic 128 BPM beat, Chrome + ffmpeg + librosa in a scratch copy) made a 1080×1920 H.264/AAC 15.0 s MP4, and the real worker drove it end to end against a stand-in store server (claim, audio, 5 heartbeats, upload as `server-render`, complete; screenshot `docs/progress/4-real-render-frame.png`). Found on the way, Studio-side and unfixed (repo read-only): `tools/sync_web.mjs` does not copy `web-app/src/analysis/bandenv.js`, so a fresh checkout dies with ERR_MODULE_NOT_FOUND; the Dockerfile copies it by hand. NOT verified: the Docker image build (no daemon in the sandbox) and the worker against the real store routes + Supabase (routes are unit-tested; the stand-in server was not the real one). Studio covers are not forwarded to the renderer.

- 2026-11-28 — **U2C Studio × Beatstore: covers to the renderer + Studio as a dashboard add-on** (same branch; no new migration). *Covers:* the claim now carries `coverUrl` (`safeCoverUrl`: https or a store path only, never r2:// / local:// / data: / http: / `//host` / credentials); the worker fetches it (token only to the store itself, 15 MB cap, third-party hosts get no credentials), centre-crops to 1024² with ffmpeg into the renderer's `film/v9/assets/covers/cover-0.jpg`, and puts the original back after the render; any cover problem is a log line, not a failed job. Verified for real: a non-square test cover rendered on the beat-cover card and mini player of a real 15 s render (screenshot `docs/progress/7-render-with-store-cover.png`) and the renderer's own cover-0 was byte-identical afterwards. *Add-on:* `/addons` (registry + install probe via `/u2c-studio/store-addon.json`) and `/addons/studio?track=` (iframe, same origin; Library nav + sidebar entry "Add-ons"; the visualizer page's "Open Studio" now goes there). `scripts/addons/sync-studio.ts` builds `public/u2c-studio/` (105 files, 4.4 MB, no licensed fonts, bridge transpiled with the repo's own `typescript`, no new dependency). The bridge (`src/lib/addons/studio-bridge`) loads the beat (`/api/audio?src=`, WAV first) and cover through Studio's own `#file` / `#coverFile` inputs, captures Studio's export (`<a download>` click) and offers "Send to store" (a chip that expands only when there is an export), with the cue sheet when one was saved; it posts `u2c-studio:uploaded` to the host page. CSP: `frame-src 'self'` added (same-origin frames only). Fixed on the way: `/visualizer` was missing from the proxy's protected paths. Verified in a real browser against the real Studio UI (APIs mocked): beat and cover loaded ("Night Shift", Studio's own BPM detection ran), a blob export was captured, presign → PUT → register fired with the right bodies, the host page showed the toast and "View on the beat page"; no console errors. NOT verified: a real Studio MP4 export through the bridge (headless export not run; the click path is Studio's `saveFile`, simulated byte for byte), and the plugin (its source is still in neither repo: the "plugin UI" was read as the Studio editor).

- 2026-11-28 — **Add-on layer: one contract for every add-on** (same branch, no migration). Studio was a one-off; now every add-on (video, covers, fashion, …) plugs into **Catalog → Add-ons** the same way. `docs/addons.md` is the guide. *Contract:* `lib/addons/manifest.ts` (`AddonManifestSchema`, zod) + one JSON manifest per add-on (`lib/addons/manifests/`), parsed when `registry.ts` loads. The schema enforces, rather than documents: **local first** (`local` is literally `true`), **cloud is an optional side** (`cloud.features` `upload` / `render`, never required to open or use), and **power declared once** (`capabilities` + `tokenScopes`: a browser add-on rides the session, a plugin / script / worker uses a personal token with the same scopes on the same routes, so web and plugin cannot drift); coherence rules (outputs need `output.send`, cloud upload needs it, cloud render needs `visualizer:render`, entry shape per kind). `lib/addons/kinds.ts` holds the vocabulary as plain constants (the in-add-on bundle must not import zod); `lib/auth/token-scopes.ts` is the browser-safe scopes list (`api-token.ts` re-exports it). *Protocol:* `lib/addons/protocol.ts` (`addon:ready`, `addon:output`; accepted only from our origin, for the framed add-on, valid UUIDs, an output kind the manifest declares; `outputHref` is the one place a result links to). *UI:* manifest-driven `/addons` list (`AddonBadges`: "Works on this computer" + "Optional cloud: …" + "Uses: …", identical on every card; "Built in" for native), generic `AddonHost` frame at `/addons/[id]` (embedded: framed, native: redirect; `/addons/studio` and `/addons/covers` are aliases). Cover Art Studio is registered as the first `native` add-on; U2C Studio is the first `embedded`. *Layout moved:* built add-ons live at `public/addons/<id>/` (was `public/u2c-studio/`) with an install record `store-addon.json` = `{ manifest, build }`; `sync-studio.ts` writes it from the registry's manifest and bundles `protocol.ts` + `kinds.ts` into the bridge. *Consistency guards:* `scripts/addons/check-addon.ts` (folder rules: record present, id/entry/local match, bridge loaded when the add-on sends results, no licensed font, no source maps) and `check-addon.test.ts`, which runs it on every built add-on, asserts the built manifest equals the registry's (stale builds fail), that every embedded add-on is built, that the bridge bundle only imports `./x.js` (plain browser, no bare specifiers), and that the bridge's `ADDON_ID` is the manifest's. Verified in a real browser: alias redirect, add-on page with both cards, bridge → protocol → host toast and link, no console errors (screenshots 8–10). NOT done: per-add-on token presets in Settings (the manifests carry `tokenScopes`; the card still offers the one "Render worker" preset), generic "open in add-on" actions on library rows beyond Make video, and the covers / fashion add-ons themselves (not built; the contract is ready for them). `BEATMAKING-VISUALS` was not touched (push access was granted for the plugin conversation).

- 2026-11-29 — **Add-ons in the Library menu, token presets, and BOTH repos changed to coordinate** (beatstore branch `claude/epic-noether-3wlpic`; Studio branch `claude/store-addon-coordination` in `philipmadupro-ship-it/BEATMAKING-VISUALS`, pushed, NOT merged to main). *Beatstore:* the manifest gains `trackActions` (`{id, label, shortcut?, path with {track}}`, strict path rule incl. a simple `?a=b`; needs `opensOn: ['track']`; unique ids). The Library row ⋯ menu now has an **Add-ons** group (`lib/addons/track-actions.ts`, `TrackCard` `addonActions` / `onAddonAction`, replacing the one-off `onMakeVideo`; `hooks/useInstalledAddons` probes install records once): Studio contributes **Make video** (V) and **Open in U2C Studio**; an embedded add-on appears only once installed; accelerators are unique across add-ons; no empty group. Settings → Access tokens presets now come from the manifests (`lib/addons/token-presets.ts`: "<name>: plugin or script" / "<name>: render worker"). *Studio (pushed to its branch):* `web-app/src/host.js` = versioned **host API** (`window.u2cHost` `loadBeat` / `setCover` / `onExport`; `u2c:ready`, installed AFTER the demo beat loads so a host's beat is not overwritten by it; `u2c:export` dispatched from `saveFile` before the download, never blocking it), `HOST-API.md`, `tests/host-api.mjs` (12 checks, all pass); `tools/u2c.py push` (stdlib; exit codes 0 / 1 / 2, verified against a stand-in store); `motion/tools/sync_web.mjs` now copies `analysis/bandenv.js` (verified: a clean renderer tree synced with the fixed script renders stills with no manual workaround); `docs/STORE-INTEGRATION.md` rewritten from plan to what is built. The bridge uses the host API when present and falls back to Studio's DOM / download click for older builds. Verified in a real browser against the NEW Studio build: host v1 detected, beat landed ("Night Shift.wav"), cover landed in slot 0, Studio's REAL cue-sheet export captured and attached to the upload (`format: u2c-cues`), no console errors; the Library menu group rendered and navigated (screenshot 11). Not done: Studio's `tests/smoke.mjs` and `tests/meters.mjs` were not re-run (meters fails here identically with my changes stashed: the system Python lacks scipy); a real MP4 export through the bridge; merging the Studio branch.

- 2026-11-29 — **Batch videos, own presets, promo pack, stems + MIDI pack** (branch `claude/addons-batch-tag-promo-stems`, off `claude/epic-noether-3wlpic`; migration 209 NOT applied). Three native add-ons (see `docs/addons.md` "Built-in tool add-ons"); render queue's per-account open-job cap 5 → 100 so a batch fits (per-beat cap stays 2); buyers with stems in their tier get `stems_pack` on the download page. Verified on the local database stack: preset saved to `addon_presets`, 4 render jobs queued, stems-pack zip served. Not done on purpose: the YouTube publisher (phase 2), voice tag (cancelled), video in share links (another thread).

- 2026-11-30 — **AUDIO-02b DAW project files on a song** (branch `claude/audio-02b-track-project-files`, migration 212 NOT applied (renumbered from 211 at merge; 211 is the YouTube publisher)). The owner wanted a project file linkable to the song directly, not only parked in a project's Files. One table `track_files` with OWNED rows (own object under `track-files/<track>/`) and LINKED rows (a DAW file already in one of the song's projects; DB-checked membership; owns no object). Rejected: `project_assets.track_id` (no song in no project, cascades with the project), link-only (no upload path), owned-only (copies), `track_stem_files` (audio-only, no signature check, returns raw url).
  - Code: shared `lib/projects/asset-intake.ts` (the project route was refactored onto it, behaviour unchanged), `lib/tracks/track-files{,-store}.ts`, `lib/projects/daw-meta-read.ts`, routes `/api/tracks/[id]/files` (+ `presign`, `link`, `candidates`, `[fileId]` PATCH/PUT/DELETE, `download`, `meta`), `DELETE /api/tracks/[id]` sweeps owned objects after the row delete, `lib/assets/from-track-files.ts`, drawer `TrackFilesSection`.
  - Tests: real-route tests over an in-memory table (upload, signature refusal, foreign / org track 404, presigned-object ownership + deletion, link membership / duplicate / non-session, replace + old-object delete, unlink keeps the project object, download headers, meta shape), delete-sweep ordering, key / view / asset-mapping units, drawer jsdom, `db:local:check` (212 check + rollback).
  - Limits: a zipped session is accepted by extension + first entry only; replacing a linked file is done in its project; no portal / share exposure by design.

- 2026-11-29 — **YouTube publisher: store beat → the producer's channel** (branch `claude/youtube-publisher`; migration 211 NOT applied). A native add-on (`youtube-publisher`, ⋯ → Publish to YouTube, `/library/publish?track=`) on a small publishing layer (`lib/publishing/`) shaped for TikTok / Reels later. *Schema:* `211_social_publishing` (`social_accounts` with a sealed refresh token, `social_publications` the log + resumable state; service-role only; same-owner trigger; `addon_presets.kind` + `publish`), check + rollback, `db:local:check` green. *Code:* templates and YouTube limits (pure, shared by form and server), OAuth state (HMAC + nonce cookie, bound to the producer), AES-GCM token box, Google client with a resumable chunked upload, a claim-based driver that resumes across functions (after() + `social-publish` cron, also in frequent-crons), routes for accounts / connect / callback / publish / progress-retry-cancel, the Publish form, Settings → Connected accounts, a Publish button on the visualizer page. *Limits to know:* uploads from an unaudited Google project are private; the default quota fits ~6 uploads a day (enforced before Google). *Tests:* metadata, secrets (token box, state, return path), driver against a fake YouTube (chunks, budget pause + resume, partial write, session gone, quota, revoked grant, 5xx retry + give up, cancel mid-upload). *Not done:* thumbnails (the promo pack's 1280×720 could be sent with `thumbnails.set`), TikTok / Instagram adapters.
