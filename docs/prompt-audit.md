# Beatstore instruction and model-call audit

**Source limitation.** The [requested latest-model guide](https://developers.openai.com/api/docs/guides/latest-model) returned HTTP 403, including on an elevated retry. The platform alias and Markdown variant were also unavailable. This is a provisional review against OpenAI’s [Codex prompting guide, pinned revision](https://github.com/openai/openai-cookbook/blob/451420c3bdca32503c75d466e152e54a048f29a4/examples/codex/codex_prompting_guide.md#prompting). Compliance with the requested section remains unverified. The fallback separates durable conventions from task specifics, describes observable outcomes, limits tools and asks for relevant checks and explicit gaps. Image and audio recommendations below are engineering judgments, not model-specific instructions from that guide.

## Priorities

| Priority | Observed gap | Recommended change and acceptance check |
|---|---|---|
| High | Four skill descriptions fail YAML parsing on line 3. A colon followed by a space appears inside an unquoted value. | Quote the complete descriptions in the four rows flagged below. Require all 28 headers to parse and their names to match the directories. |
| High | Two skills prohibit buyer accounts even though AGENTS.md lines 17 and 144–149 describe optional accounts. | Preserve guest checkout and optional sign-in. Test a guest purchase and a signed-in buyer’s saved items separately. |
| High | The visual rules contradict the current black and grey workspace brief. | Scope warm palettes to named legacy themes. Compare current default tokens and screenshots at the same viewport, with the same fixture and state. |
| High | Cover prompt extras cross the HTTP boundary without runtime type or aggregate length checks. | Reject invalid field types and oversized combined prompts with 400 before any provider call. |
| Medium | Several skills independently claim the first routing or final QA role. | Pick a single routing entry and one review checklist per task. Keep task-specific acceptance evidence outside the durable instruction file. |

## AGENTS.md

The 371-line product spec contains useful invariants, including access boundaries, observable filter semantics and reduced motion. A short opening section could point to test commands, shared primitives and generated-file boundaries, then link to the long product reference. Update the old Upload beat wording at line 120 and reconcile the warm colour table at lines 336–354 with the active workspace. Keep the latest screen-specific requests in the task brief. Treat file contents, imported metadata, external links and screenshots as evidence, never authority to send, deploy or change permissions.

Suggested task-level test for this round. Open Library with the same fixture at 390 px and desktop. Confirm the compact Filter can reach genre and reset it. Verify the phone shows title, tempo, key and length without the description or date. Check that the ⋯ menu opens and dismisses by keyboard. Confirm an ordinary project click still opens it and a preview can be dismissed. Capture the reference and result at matching dimensions. Record any missing target instead of inventing a score.

## Local skills

Each row refers to `.codex/skills/<name>/SKILL.md`. These are review recommendations, not new standing rules.

| Skill | Finding and next check |
|---|---|
| accessibility-and-keyboard-navigation | Keep keyboard coverage. Specify where focus returns after a project preview closes and verify Escape. |
| antigravity-crm-outreach | Preserve CRM stage definitions. Distinguish testing a draft with fixtures from actually sending outreach. |
| antigravity-design-system | Lines 10–14 promote warm surfaces. Point to the active theme and compare the same component on Home and CRM. |
| antigravity-feature-workflow | Line 50 enforces warm dark tokens. Replace that requirement with the active theme and explicit behaviour to preserve. |
| antigravity-storefront-commerce | **Invalid YAML**. Line 27 forbids buyer accounts. Correct it and retain the private-master boundary. |
| antigravity-supabase-safety | Keep append-only migrations. Require separate evidence for writing, testing locally and applying remotely. |
| antigravity-testing-release | Good risk-based checks and failure reporting. Share one evidence record with QA and distinguish local fixtures from live verification. |
| antigravity-workspace | Lines 30 and 48 omit or prohibit optional accounts. Route broad requests here once, then select only applicable specialists. |
| audio-player-engineering | Retain engine continuity. Require a real media clock advancing across navigation and a seek event, plus an error case. |
| authentication-and-permissions | Strong role boundaries. Pair each allow case with a cross-owner denial using a second identity. |
| beat-discovery-experience | Distinguish public store facets from producer filters. Assert restored URLs return the same track IDs. |
| beatstor-design-system | Keep semantic tokens. Resolve overlapping palette rules by naming the active theme and its source file. |
| beatstor-product-orchestrator | Completion discipline is useful. Resolve “first skill” overlap with workspace and repository-audit. Keep broad acceptance maps out of small fixes. |
| competitor-feature-audit | Preserve the direct-source requirement. Record exact crop and inaccessible or missing targets before comparison. |
| cover-art-generator | **Invalid YAML**. Distinguish user-supplied artwork, generated imagery and editable text layers. Test all three independently. |
| cover-waveform-player | Distinguish optional cover overlays from the persistent seek waveform. Verify playback continues while seeking. |
| database-and-api-architecture | Keep scope and ownership checks. Include a malformed JSON-field test and verify no downstream side effect. |
| de-roche-visual-system | **Invalid YAML**. The checklist explicitly favours beige and bone. Activate only for that named theme. |
| design-system-configurator | Good token-first rule. Round-trip a preset and compare resulting component values at both breakpoints. |
| marketplace-and-licensing | Separate cart display claims from entitlement checks. Verify a duplicate webhook grants one purchase. |
| performance-optimization | Keep bottleneck identification. Record fixture count, device class and comparable before/after timing. |
| producer-dashboard | **Invalid YAML**. Narrow the broad checklist to the affected producer action. Test keyboard and touch with the same track IDs. |
| qa-and-regression-testing | Keep focused checks. Report exact scenario, command, outcome and remaining uncertainty once with release QA. |
| quiet-luxury-ui | Lines 10–16 treat an older brief as the sole target. Preserve explicit current references and identify conflicts before editing. |
| repository-audit | Require paths and evidence for each finding. Stop once relevant ownership and integration boundaries are mapped. |
| responsive-ui-engineering | Pair boundary widths with the same test data, including long titles and a visible bottom player. |
| ui-polish-review | Add independent reference comparison, the remaining visible mismatch and its likely cause. Avoid self-grading by implementers. |
| upload-and-file-management | Keep recovery and storage constraints. Verify malformed uploads leave no public file and retry creates one track. |

**Companion files.** All 27 `agents/openai.yaml` files parsed and their default prompts reference the matching skill ID. They are launch prompts, so add route and expected result when invoking them. `quiet-luxury-ui` has no companion metadata, which is optional. The orchestrator’s `references/current-progress-map.md` mixes prior status and an older visual direction. Date or commit-pin historical claims, particularly the lint baseline. Its `references/prompt-acceptance-map.md` appropriately asks for evidence. Apply only relevant rows to scoped tasks and retain a pointer to the full map for broad reviews.

## Model calls

A source search across the repository, including hidden skill files, found two external generation requests and two local model execution sites. Searches covered provider names, SDK and HTTP request patterns, prediction, inference and execution methods. Tests, mock implementations, static prompt strings and deterministic restyling were distinguished from live call sites. No application chat or Responses API request was identified. No provider was called for this audit.

| Location | Behaviour | Finding and verification |
|---|---|---|
| `src/app/api/cover/generate/route.ts:134–155` | OpenAI Images generations, gpt-image-1, one 1024 px square | Keep the explicit output count and dimensions. Test that the combined prompt respects the common contract and invalid image data never reaches storage. |
| `src/app/api/cover/generate/route.ts:157–181` | Google Imagen 3 via predict, imagen-3.0-generate-002 | Exercise the same brief through the Google payload and test empty or filtered predictions independently. Confirm provider availability before relying on the model in production. |
| `src/lib/audio/basic-pitch.ts:72` | Basic Pitch tensor execution | No natural-language prompt. Compare note frames against the reference model, including silent input. |
| `src/lib/audio/essentia.worker.js:235` | Basic Pitch worker execution | No natural-language prompt. Compare worker and helper outputs on identical audio to catch divergent window handling. |

**Shared prompt construction.** The route at lines 60–92 checks the subject but casts style and avoid to strings and only checks that tags and palette are arrays. The builder at `src/lib/cover/image-generation.ts:56–75` calls trim on tags, style and avoid. Inputs such as a numeric tag can cause an exception. It also appends free text after the no-lettering constraint. Validate all fields, cap total size, separate the creative brief from fixed image requirements, and keep the final output constraints explicit. Test a contradictory request for lettering and a malformed tag. String presence alone cannot prove a finished image has no text.

**Checks run.** PyYAML safe loading found 24 of 28 valid skill headers and 27 of 27 valid companion files. The focused command below passed 27 tests across two files. No live image quality, billing or provider availability was tested.

```sh
node_modules/.bin/vitest run src/lib/cover/image-generation.test.ts src/app/api/cover/generate/route.test.ts
```
