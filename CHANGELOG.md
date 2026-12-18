# Changelog

All notable changes to the toolkit and its tools. Entries are grouped by a **Toolkit**
section (the deployable suite, versioned in `package.json`) plus one section per tool
(each versioned independently in `src/tools/registry.tsx`). Newest release on top.
See [RELEASING.md](RELEASING.md) for how versions are bumped.

## [Unreleased]

## [1.7.0] — 2026-12-18

### Toolkit
- **Fixed: `fetch:raw` could return old recipes.** The CDN caches `recipes.d.json` for up to
  7 days, so the plain URL still gave the 17 November file (1763 recipes) while the market
  catalogue was already current. Built from that mix, the 350 new items would all have been
  uncraftable. Each URL now gets a unique query string, which fetches the current file.
- **DAT-15 (new), DAT-7:** worn gear that no recipe makes or uses is left out of the dataset.
- No type or output-shape changes were needed. The two new upstream fields
  (`entity.attributeStats[].value` and `.format`) are ignored.

### Crafting Planner 1.6.0
- Game data refreshed from upstream (2026-12-18, recipe file dated 2026-12-17): 2063 raw
  recipes (was 1763), 2406 items (was 2100), 2016 recipe variants across 1990 output items
  (was 1735 across 1723).
- **New craftable content** (313 items): jewellery (bracers, rings, earrings, necklaces and
  headwear) with its cut gems, settings, bands, clasps, foils and filigree; Pilgrim's arms,
  hands, head and legs in cloth, leather and plate; Yule masks, crowns and decorations;
  horseshoes; Salvage Tools; and props such as the Open Fire and Watering Trough.
- **Salvage recipes**: 14 materials can now also be made from scraps (charcoal, coarse
  cloths, rawhide, boiled leather and every metal ingot). They appear as alternative paths;
  the default path of every existing item is unchanged.
- 274 existing recipes changed, mostly armour and staves that now need jewellery components.
  Silver Ingot went from 5 ore + 50 charcoal to 10 ore + 20 charcoal.
- **45 old jewellery items are gone** (DAT-15). Upstream dropped their recipes but still lists
  them in the market catalogue. Five shared a name with a new craftable item (e.g.
  Oakwarden's Tiara). *Known cosmetic effect:* a saved list that targets one shows its raw ID
  as a gather row.
- The Construction Hammer left the catalogue. 28 items were renamed (Aurum Ingot → Gold
  Ingot, Handspear → Spear, the guild signs). IDs are unchanged, so saved lists still work.
- Checked: no dangling ingredient IDs or recipe cycles; every recipe variant, and a
  stale-list simulation over every previous item, plans with 0 crashes and 0 warnings; all
  2169 referenced icons are on disk.

### Gathering Optimizer 0.2.0
- **GATH-4, 9, 10, 13, 15, 16; GDAT-1, 8, 9:** one **Effective level** field (level + all level
  buffs) replaces the skill field, the skill buff picker and the custom +N. Saved inputs carry
  over. A tool's min skill is now checked against the effective level.
- **GATH-3, 13, 15, 17; GDAT-1, 2, 3, 7, 8:** damage buffs are shown, as a typed **Damage
  multiplier** from 1.00 to 4.00. The buff pickers (GATH-16, GDAT-9) and the data file's buff list
  and feature flag are gone.
- **GDAT-7, GATH-15:** the damage multiplier counts for the first hit on a node only, since the
  buff has a cooldown.

## [1.6.0] — 2026-12-03

### Toolkit
- **New tool:** the Gathering Optimizer, at `/gathering`. Specs GDAT and GATH, ADRs 0016–0018.
- Shell tests: `findBy*` queries wait up to 20 s. The 1 s default failed SHL-7 and SHL-8 in
  a full run.

### Gathering Optimizer 0.1.0
- **GATH-1–10, 12–17, N1, N2:** the node ladder, with skill, buffs, owned items and remembered inputs.
  GATH-11 (provenance labels) was withdrawn before release; GATH-17 replaces it.
- **GDAT-1–9, N1, N2:** `data/gathering.json`, its validator, the formula registry and the model.
  Damage is ⌊2.9 + IP / 30⌋, fitted to in-game observations. Skill IP and several tool values are
  still placeholders in the data.
- **GDAT-8:** 35 nodes with HP and hardness from a one-time import.

## [1.5.2] — 2026-11-03

### Toolkit
- **Specs and tests for everything.** The repo adopted the code-factory workflow:
  18 feature specs (188 acceptance criteria, all Implemented), 4 epics plus a roadmap,
  `docs/architecture.md` and 15 ADRs. Every AC has a passing test that cites it
  (`trace.mjs --report`: 188/188); the suite grew from 109 to 285 tests. Tests added
  for existing behaviour each failed against a deliberately broken copy of the code
  first (recorded per commit). See `docs/factory-adoption-plan.md`.
- **Fixed SRV-5:** an unknown `/api/...` path fell through to the SPA fallback and
  returned `index.html` with 200. It is now 404 `{ "error": "not found" }`, for any
  method.
- **Fixed SRV-10:** with the database down, the day's first `/healthz` from each address
  got 500 from visitor tracking instead of 503 "db unavailable". Visitor counting is
  now best-effort and never changes a response.
- Refactors with no behaviour change, each checked against the previous output:
  `createApp()` in `server/app.ts` (the same responses to the same probes), and the
  pipeline rules in `scripts/datasetRules.ts` and `scripts/iconPlan.ts` (the same
  dataset, ignoring `meta.generatedAt`). New: `npm run check:dataset`.
- Docs: the README is slimmer and links to the specs. RELEASING.md requires a passing
  trace before a release. SPRINT_PLAN.md is gone (its open items are the roadmap epic),
  and the Teamcraft analysis moved to `docs/research/`.

### Crafting Planner 1.5.2
- **SHR-8:** a list the server doesn't have (never created, or swept after 90 idle days)
  showed an empty, editable list where every edit failed. It now shows "This list
  doesn't exist any more" with "Remove from my lists", and stops polling.
- **PRG-7:** dismissing the display-name prompt dropped the write, and the prompt came
  back on every keystroke. The write is now saved unattributed, and the prompt isn't
  shown again until a reload or "set your name".
- **EDT-9:** "clear" asks before emptying a shared list for everyone.
- **SHR-5, MDX-10:** "Copy link" and "Copy as Markdown" show "Copy failed" when the
  clipboard is blocked, instead of doing nothing visible.
- **SRCH-4:** search shows readable category names instead of internal IDs.
- **PLAN-10:** the summary's tier count only counts tiers with crafts left.
- **OWN-8:** fractional have amounts are rounded down before saving.
- **LST-6:** renaming from the directory retries up to 3 times on a concurrent edit, like
  other edits.
- **LST-9:** the directory's "delete" button is now "remove", because it only removes the
  list from this browser.

#### Verification (2026-11-03)
- Typecheck clean; 285/285 tests pass; `trace.mjs --report` passes 188/188; spec lint
  clean; `npm run build` succeeds.
- `dist-server` smoke probes: only `/api/nope` changed (200 `index.html` → 404 JSON);
  `/healthz`, `/`, a deep link, an asset, an icon and an unknown token are unchanged.
- `npm run check:dataset` matches the committed dataset.

## [1.5.1] — 2026-11-02

### Toolkit
- Patched the advisories in the production dependency tree (lockfile only, no
  `package.json` range changes, no majors): `hono` 4.12.27 → 4.13.16,
  `@hono/node-server` 2.0.6 → 2.1.6, `react-router(-dom)` 7.18.0 → 7.18.5. The
  production tree now audits clean. Of the four advisories, only one was reachable
  here — `serveStatic` double-decoding the request path, which can bypass
  middleware mounted on a path prefix; impact was low because `securityHeaders`
  and `visitorTracking` are mounted on `"*"` and the API routes are registered
  before `serveStatic`. The others cover features this app does not use (CORS
  middleware, `parseBody`, `hono/jsx`, the proxy helper, language middleware,
  `toSSG`, WebSockets), and the react-router one is RSC-mode CSRF while this is a
  plain client-side SPA with no server actions.
- Six advisories remain in the vitest / vite-node dev toolchain
  (`@vitest/mocker`, the esbuild dev-server issue, `tinypool`). They are
  devDependencies, pruned by `npm prune --omit=dev` before the service starts, and
  clearing them requires a vitest 2 → 4 major upgrade — deliberately left for its
  own change.

### Crafting Planner 1.5.1
- **Fixed: 126 item icons were broken.** The icon CDN host moved. `ICON_BASE`
  still pointed at `gtcdn.info`, which now answers every icon path with a 404
  whose body is the 6-byte string `Error` (verified against 10 sampled paths: all
  404 there, all 200 on `cdn-hosted.gaming.tools`). Because `fetch:icons` ran
  `curl` without `--fail` and then tested only for the file's *existence*, those
  404 bodies were saved as `.webp` files and counted as successful downloads — so
  the affected items served a 6-byte "image" with a 200 and showed as broken
  rather than falling back to the placeholder. Accumulated silently since the host
  changed: 58 files dated 2026-06-28, 26 dated 2026-07-07 and 42 from the v1.5.0
  refresh. All 126 are now re-downloaded and valid.
- The pipeline now fails loudly instead: `curl --fail` never writes an error body,
  every downloaded file is checked for the WebP `RIFF`/`WEBP` magic, anything
  invalid is deleted so the app's placeholder takes over, and pre-existing corrupt
  files are discarded and re-fetched on every run. That last part matters on the
  host, which seeds each release from a shared icon cache — without it a bad file
  would be republished forever.
- Fixed a build artifact being published: `fetch:icons` wrote its curl config to
  `public/icons/_curl.cfg`, which the build copied into `dist/icons/` and the
  server served publicly — it listed absolute build paths (on the host,
  `/opt/pax-planner/releases/<stamp>/...`). It is now written to a temp directory
  and deleted after use, and a stale copy is cleaned from the icon directory.

#### Verification (2026-11-02)
- 1897/1897 referenced icons present and valid WebP; 0 missing, 0 invalid, no
  non-WebP files left in `public/icons/`.
- Typecheck clean, 109/109 tests pass, `better-sqlite3` loads and runs.
- Built artifact serves correctly: `/healthz`, CSP header on every response,
  `no-cache` on `index.html` and deep links, `immutable` on `/assets/*`, and the
  dataset chunk hash is unchanged from 1.5.0 so cached copies stay valid.
- Encoded-path probes (`..%2f`, `%2e%2e`, `..%5c`, `/api%2flists`) return the SPA
  fallback, never a file outside `dist/`, and keep their security headers.

## [1.5.0] — 2026-10-30

### Crafting Planner 1.5.0
- Game data refreshed from upstream (2026-10-30): 1763 recipes (was 1730), 2100 items
  (was 2174), 1735 recipe variants across 1723 output items (was 1705 across 1693).
- **New craftable content**: mounts gear — 9 saddles across riding/pack/courser lines,
  tiers 1–4 (`mounts` is a new `mainCategoryId`); 9 Shepherd's Hushed Canopy helms
  (tiers 2–4 × common/uncommon/rare); 9 Ancient Sylvan Staves (tiers 2–4 × rarity);
  and three Radiant Hart / summer props (Chandelier of the Radiant Hart, Trophy of the
  Radiant Hart, Ward of Demira). Plus new gatherables: Radiant Hart Antlers, Blessed
  Sevenfold, Hemp Fiber, Pumice, Sugarcane and several herbs, flowers and foods.
- **Upstream de-duplicated its prop ids**: 119 `item_prop_*` market aliases were retired
  in favour of the canonical `building_prop_*` ids they duplicated. Every one of those
  items still exists, still has the same name, and is still craftable under its
  canonical id — this removes a duplicate catalogue entry, it does not remove an item.
  None of the retired ids was craftable, so no plan changes shape.
  *Known cosmetic effect:* a saved list that targeted one of the retired alias ids shows
  the raw id (e.g. `item_prop_bear_rug`) instead of "Bear Rug". Such a row was already a
  non-craftable gather row before this update, so nothing stops working — only the label
  degrades. Re-adding the item from search picks up the canonical id.
- 4 items genuinely left the catalogue: Short Wood Stock, Short Fine Wood Stock,
  Sandstone, Plain Tunic. None was craftable and none is referenced by any recipe.
- 22 recipes were rebalanced upstream (building-piece material costs up or down, and the
  hunting trophies now additionally require the animal's carcass/antlers/horns).
- One name fix: "Meirothea’s Yule Flame" → "Meirothea's Yule Flame" (curly apostrophe).

### Toolkit
- Upstream raw schema gained fields we do not consume and is otherwise unchanged — see
  the verification note below. No pipeline or type changes were needed.

#### Data verification (2026-10-30)
- **Consumed source fields: unchanged.** Every field `build-dataset.ts` reads (`id`,
  `name`, `iconPath`, `mainCategoryId`, `categories`, `tier`, `quality`, `maxStackSize`,
  `skillRequired`, `outputs[].count`, `itemIngredients[].count`) has the same shape and
  type as the previous fetch. The `quality` and `skillRequired.name` value sets are
  identical, so the rarity mapping and profession labels still cover everything.
- **Additively extended upstream**: recipe key-paths went 122 → 146. New and ignored:
  a whole `outputs[].entity.mount` object (`mountType`, `cargoSlots`, `attributeStats`,
  `skillScaling`, …), `itemIngredients[].entity.inventorySize`, and
  `outputs[].entity.spell.costAmountMax`. One field disappeared,
  `itemIngredients[].entity.entityType`, which the pipeline never read. The market
  catalogue's own shape is unchanged.
- **Output shape stable**: `Item`, `ItemRecipes` and `RecipeVariant` are structurally
  identical to the previous dataset, with one narrowing — no item has a null `iconPath`
  any more (was 9), which the `string | null` type already allowed.
- **All normalization rules held unchanged**: the same 2 forced-raw items, 5 dropped
  refinement recipes, 13 collapsed same-input variants and 11 items with alternative
  paths as the previous run.
- **Engine checks**: no dangling ingredient ids, no malformed recipe entries, and all
  1723 craftable items plan with 0 crashes and 0 warnings. A stale-list simulation over
  all 123 retired ids produced 0 crashes and 0 warnings. All 1897 referenced icons are
  present on disk and non-empty. Typecheck clean, 109/109 tests pass.

## [1.4.0] — 2026-08-23

Capacity, correctness and operations work against the real production shape: an Oracle
Always Free `VM.Standard.E2.1.Micro` — 1/8 OCPU and 1 GB RAM, roughly 125 ms of full-core
CPU per wall second. [docs/CAPACITY.md](docs/CAPACITY.md) records the arithmetic behind
every constant below.

### Crafting Planner 1.4.0
- **Poll interval 3s → 10s**, with jitter, no overlapping requests, paused while the tab is
  hidden, and an immediate catch-up poll on focus. Roughly 3× the concurrent-tab ceiling.
- **Progress writes are fenced per item** on a monotonic poll sequence number. A snapshot
  the server built *before* a local write committed could previously land afterwards and
  roll that write back on screen until the next tick — a 3-second flicker that widening
  the poll would have turned into a 10-second wrong value. A snapshot may now only replace
  an item's value if its poll was issued after the write was acknowledged. The rules live
  in `lib/progressMerge.ts` as a pure function so the ordering cases are testable directly.
- `setOwned` reads a **synchronous progress mirror** rather than React state, mirroring the
  existing `defRef` pattern. It takes an absolute quantity but sends a delta, so two quick
  edits ("5", then "8") each subtracted from 0 and landed on 13.
- **Failed progress writes roll back** instead of leaving an unsaved value looking saved.
- **Definition edits rebase up to 3 times** instead of once; clients hold a stale version
  longer at a 10s poll, so genuine 409s are more common.
- **The item dataset is a lazily loaded, separately-hashed chunk.** It is ~1.5 MB and was
  inlined into the main bundle, sharing its content hash — so every code deploy invalidated
  it and re-sent the whole catalogue. Main bundle 1,820 kB → 248 kB (182 kB → 82 kB
  gzipped); landing page ~185 KB → ~85 KB. Consumers keep the synchronous API via
  `getDataset()`, which throws rather than returning an empty catalogue if reached before
  the load resolves.
- The planner footer states the **90-day retention window**, from a constant shared with
  the server so the UI cannot misstate the policy.

### Toolkit 1.4.0

#### Serving cost
- Caddy compresses (`encode zstd gzip`); nothing was compressed at all before.
- `/icons/` gets a 30-day cache policy. Icons fell into the `no-cache` bucket, and
  `@hono/node-server`'s `serveStatic` sends `Last-Modified` but never answers a
  conditional request with a 304 — so every reload re-downloaded every icon on screen in
  full (~75 ms of CPU per page view). Long `max-age` rather than `immutable` so replaced
  artwork self-heals within a month.

#### Rate limits
- **Split by method**: reads 240/min, writes 120/min, creates 600/hour. The old flat
  60/min sat *below* the app's own poll rate — the limiter keys on client IP, so a few
  tabs behind one NAT exhausted the allowance and the app 429'd people for normal use.
- `clientKey()` falls back to the peer socket address before the global `_shared` bucket,
  so bypassing the proxy no longer collapses every client into one budget.

#### Retention
- Lists with no **write** activity for `LIST_TTL_DAYS` (default 90, `0` disables) are
  swept daily, progress cascading with them. `POST /api/lists` is unauthenticated and
  nothing ever deleted a list, so the database only grew — and it shares the boot volume
  with the OS.
- `updated_at` was the wrong clock: it moves with `version`, i.e. only on definition
  edits, so a group that had settled its targets and was only ticking items off would look
  untouched and be swept while in active use. Progress writes bump a separate
  `last_activity_at` and deliberately leave `updated_at` alone. Reads do not count — that
  would mean a write on every poll.
- The migration backfills `last_activity_at` from the later of the definition timestamp
  and any progress against the list, so the first sweep after deploying cannot delete
  lists that are in use.

#### Operations
- **`deploy/deploy.sh`**: each release is built as a git worktree in its own directory,
  and `current` only moves after the build, typecheck, tests *and* a `/healthz` probe
  pass — rolling back automatically otherwise. The old flow built in the live directory,
  where an OOM-killed `npm ci` left no `node_modules` and no way back.
- **The server is compiled** (`scripts/build-server.mjs`, esbuild → `dist-server/`), so
  `npm start` is plain `node` and nothing on the production start path is a
  devDependency. `npm prune --omit=dev` runs after each build.
- **`deploy/backup.sh`**: consistent `sqlite3 .backup` snapshots on cron (not `cp` — the
  server holds the database open in WAL mode). The off-box copy is scripted but must be
  enabled by hand.
- **`server/diskGuard.ts`** refuses `POST /api/lists` with a 503 below 256 MB free,
  failing *open* if the disk cannot be measured. `GET /healthz` reports it, and
  `deploy/disk-alert.sh` warns from cron at 80% / 90%.
- `openDb()`'s default path is anchored to cwd rather than the module's directory:
  bundling moved the module, so `npm start` silently opened a different, empty database
  than `npm run server` had been using.
- `.gitattributes` pins `*.sh` to `eol=lf`. A CRLF shebang fails on Linux with
  `bad interpreter: /usr/bin/env bash^M`, which would break exactly the deploy and backup
  scripts meant to be the safety net.
- Indexes on `visitors(first_seen, last_seen)`; `/api/stats` grouped by both with no index.

#### Security
- A strict **Content-Security-Policy** (`default-src 'self'`, `script-src 'self'` with no
  `unsafe-*`), plus `nosniff`, `Referrer-Policy` and `X-Frame-Options`, set by the app in
  `server/securityHeaders.ts` rather than the proxy — the policy has to change when the
  app loads something new, so it belongs next to the code that would break it and is
  testable locally. Caddy keeps HSTS. The only relaxation is inline *styles*, which the
  recipe tooltip needs to position itself.

## [1.3.0] — 2026-08-23

### Crafting Planner 1.3.0
- **Layout presets.** The plan can now be grouped three ways, switched from a new
  toolbar above it: **Tiered** (the previous fixed view, still the default), **Flat**
  (the engine's dependency order in one list) and **By profession** (grouped by station,
  deepest components first within each). Borrowed from FFXIV Teamcraft's layout system,
  cut down to three presets — see [docs/research/teamcraft-analysis.md](docs/research/teamcraft-analysis.md).
- **Hide completed** drops rows the owned stock already covers and reports how many it
  hid; **every section heading collapses**, caret and `aria-expanded` included.
- **Ready badges** on craft steps that nothing unfinished in the plan blocks. Raw
  ingredients deliberately don't block — computing an honest "craftable now" count would
  need a surplus/reservation pass, since owned stock is already subtracted at every node
  and a naive `min(floor(owned/count))` double-counts material spent upstream.
- **Stack counts** ("4 stacks", "1 stack + 10") on any row above one inventory stack,
  from the existing `maxStackSize`.
- **Copy as Markdown** puts the plan on the clipboard as a GitHub/Discord checklist.
- **Archive** retires a finished list without deleting it, behind a "Show archived"
  toggle; and a search box on the directory page starts a list from a single item.
- View settings (preset, hide-completed, collapsed sections) are stored **per browser and
  per list** in `lib/prefs.ts`, so collaborators on a shared list each keep their own view
  and switching views never touches the version-guarded list definition.

#### Internals
- Grouping/filtering/row derivation moved out of `PlanView.tsx` into a pure
  `engine/view.ts` (`buildPlanView`, `computeReady`, `stacksFor`). It's unit-testable
  without a DOM library — there is none in this repo — and `engine/markdown.ts` renders
  from the same view model, so the export can't drift from the screen.
- Readiness is computed over the full step list *before* hide-completed filtering, or
  hiding a row would silently unblock its consumers. It's two linear passes with no
  recursion, so a recipe cycle degrades to no badge rather than hanging.
- `totals.tierCount` derives from the step list, not the section count, so the summary
  reads the same under every preset.
- Gather is one section under every preset: `GatherStep` carries neither a tier nor a
  profession. Its rows now sort by display name rather than raw item id.
- `ListEntry.archivedAt` is optional, so stored entries need no migration. `setArchived`
  passes `updatedAt` through explicitly — the directory sorts by it, so archiving would
  otherwise reorder the list at the moment it's hidden.
- Engine test fixtures extracted to `engine/testFixtures.ts`; new tests cover the view
  model, readiness, stacks, the Markdown serializer (exact strings, not snapshots),
  prefs sanitization and archiving. 72 tests total.
- `Search` takes an `autoFocus` prop (default true) so the directory's search box doesn't
  steal focus on load; the mobile full-width `.path-select` rule is now scoped to
  `.row-controls` so it can't reach into the new toolbar.

## [1.2.1] — 2026-08-22

### Crafting Planner 1.2.1
- Game data refreshed from upstream (2026-08-22). Item and recipe counts are
  unchanged (2174 items); the update is a naming pass plus two removals.
- Crafting skill `skill_jewelerycrafting` renamed **Jewelry Making → Jewelcrafting**
  upstream (52 recipes). The skill id is unchanged and the app treats the profession
  as an opaque display/sort string, so this flows through with no code change.
- 70 items renamed, mostly the crafting-station tier scheme: the tier-1 name loses its
  `Basic ` prefix and the tier-2 name gains `Artisan ` (e.g. "Basic Alchemy Table" →
  "Alchemy Table", and the old "Alchemy Table" → "Artisan Alchemy Table"). Note the
  tier-2 rename reuses a name that previously belonged to tier 1, so a search for the
  bare station name now matches the tier-1 station. Also "Plank" → "Wooden Plank",
  "Bird Feathers" → "Feathers", "Hawthorne Heartwood" → "Hawthorn Heartwood".
- **Pure Glass** and **Intense Mead Base** lost their only recipe upstream and are now
  gathered raw materials rather than crafts (`recipeCount` 1707 → 1705). They remain in
  the item catalog via the market feed, so they still appear in search and can still be
  added to a list — the planner just no longer expands them into ingredients.
- A duplicate by-hand Wooden Arrow recipe was dropped upstream; no dataset effect, as
  the same-input rule already collapsed it into the surviving yield-5 recipe.
- Verified: both source files' schema is byte-for-byte structurally identical to the
  previous fetch, the market catalog is unchanged, all normalization rules held (same
  2 forced-raw, 5 dropped refinements, 11 items with alternative paths), no dangling
  ingredient references, and all 1693 craftable items plan without warnings.

## [1.2.0] — 2026-07-11

### Toolkit
- Static SPA now sets explicit `Cache-Control`: fingerprinted `/assets/*` are
  `immutable`, but `index.html` is `no-cache`, so a redeploy is picked up on the next
  load instead of serving a stale cached bundle. This fixes share links opening the
  landing page until a hard refresh (`server/index.ts`).
- Rate limits retuned for server-backed list creation: general `/api/*` 120→60/min,
  `POST /api/lists` 10→600/hour (`server/index.ts`).

### Crafting Planner 1.2.0
- Every list is now a shared, server-backed list with a single canonical
  `/planner/<token>` URL — the open list's address bar *is* its share link. The old
  split (local `/planner/<uuid>` vs. shared `?list=<token>`) is gone; the `useList`
  local mode and localStorage list bodies are removed.
- Backward compatible: `?list=<token>` links redirect to `/planner/<token>`; old
  `/planner/<uuid>` bookmarks still resolve; existing local lists are promoted to shared
  lists on first open (content preserved), keyed by the unguessable 128-bit token.
- Renaming a list from a directory card now pushes the new name to the shared list
  (version-guarded), so collaborators see it — not just a local relabel.

## [1.1.0] — 2026-07-07

### Toolkit
- Data pipeline documented (`scripts/README.md`): stages, normalization rules, update
  workflow, and the curation model (dataset is generated — curate in `build-dataset.ts`).
- Root README artifact-status fixes (dataset committed; icons/cache gitignored).

### Crafting Planner 1.1.0
- Game data refreshed from upstream (2026-07-07): +30 items, +23 recipes — the
  archery/hunting update (recurve bows, arrows, arrow shafts, bow strings, archery
  targets, hunting trophies, new raw materials). Purely additive; all normalization
  rules held.
- Fixed a stale-closure revert when two items' shared "have" amounts were edited in
  quick succession (shared-mode `owned` now derived from the progress map).
- Fixed history navigation between two list URLs showing the previous list's state
  (editor keyed by list id).
- Fixed the unstyled search "No items match" message (now a dropdown panel).
- Fixed an unparseable 409 body fabricating an empty version conflict that corrupted
  the client's version ref.
- Server rejects non-positive target quantities and floors fractional ones; the
  target-qty input floors client-side to match.

## [1.0.0] — 2026-07-01

### Toolkit
- First tagged release. Shared shell (header/nav, landing page), registry-driven tool
  suite, and the optional share backend (Node + SQLite).

### Crafting Planner 1.0.0
- Item search and crafting-list building with per-target quantities.
- Flattened plan rolling up every intermediate craft and raw material, aggregated
  across targets.
- Tiered craft view sorted by profession; components shown once in their deepest tier.
- Owned-stock subtraction (sub-trees pruned).
- Alternative crafting paths for recipes with genuinely different inputs.
- Sharing & near-real-time collaboration (share links, display-name handles, shared
  progress via polling).
- Mobile two-line row layout.
