# Gathering Optimizer: node ladder
Key: GATH · Status: Draft · Owner: — · Updated: 2026-11-29

## Story
As a player, I want to pick a node and see the fewest hits I can break it in and the cheapest
tool and oil that gets there, so that I gather fast without overspending Item Power.

## Context
- Architecture: [architecture.md](../../architecture.md) §3. This is the second tool:
  `src/tools/gathering/`.
- ADRs: [0001](../../adr/0001-split-the-suite-into-tools-behind-one-registry.md) (registry),
  [0002](../../adr/0002-run-the-recipe-engine-in-the-client-and-keep-the-server-as-s.md) (client-side engine),
  [0016](../../adr/0016-keep-gathering-values-in-a-hand-curated-module-separate-from.md),
  [0017](../../adr/0017-put-the-damage-formula-behind-one-pure-function-chosen-by-th.md),
  [0018](../../adr/0018-keep-gathering-optimizer-inputs-in-the-browser-only.md)
- Related: [gathering epic](../../epics/gathering/epic.md) #2. Depends on gathering-data
  (GDAT). Code (planned): `src/tools/gathering/{Gathering.tsx,engine/ladder.ts,lib/prefs.ts}`.
- Terms (and those in GDAT):
  - **combo**: one tool with no oil or with one oil. Its IP is the tool's Item Power + the oil's
    Item Power + bonus IP.
  - **usable**: a combo whose tool matches the node's profession, has hardness ≥ the node's
    hardness and min skill ≤ the player's skill, and, when "Only what I own" is on, whose
    tool and oil are both ticked as owned.
  - **threshold IP for n hits** (per tool): the smallest whole IP, from 0 to the IP cap, at
    which that tool breaks the node in n hits or fewer.
  - **ladder**: the table for one node, one row per hit count.
  - **best row**: the ladder row with the fewest hits.

## UX decisions (2026-11-29)
- The main view is the **node ladder**: pick one node and read its rows. A per-tool matrix of
  every node is a later feature (GMAT).
- Inputs: profession, node, **skill**, **bonus IP and bonus damage %** (for buffs), and
  **owned tools and oils**.
- Results name **concrete combos** (tool + oil), not only IP numbers.
- Inputs are remembered in **localStorage only**: no URL state and no server.

```
┌ Mining | Woodcutting ┐
Node  [Iron Ore Vein ▾]     HP 1200 (est.) · Hardness 2
Skill [ 24 ]   Bonus IP [ 0 ]   Bonus damage [ 0 ]%
[ ] Only what I own  (tools ☐☐☐ … oils ☐☐☐☐)

Hits │ Needs IP │ Cheapest combo               │ Combo IP
  9  │   200    │ Iron Pickaxe                 │ 200
  8  │   236    │ Iron Pickaxe + Sanctified Oil │ 250  (+14)
  7  │   281    │ Tempered Iron Pickaxe         │ 300  (+19)
★ 6  │   338    │ Wrought Iron Pickaxe + Oil II │ 375  (+37)
  5  │   410    │ out of reach with your gear
```

## Scope
In: the `/gathering` route and its landing card, the inputs, the ladder, the best row, the
out-of-reach row, empty states, estimate markers and remembered inputs.
Out: the multi-node matrix (GMAT), stamina and durability, sharing inputs by link.

## Acceptance criteria

### GATH-1: The optimizer is a tool on the landing page
Given the registry,
When `/` opens,
Then there is a "Gathering Optimizer" card linking to `/gathering`, with its version and
description, next to the Crafting Planner card. The header links to it too (SHL-1, SHL-2).

### GATH-2: Picking a profession lists its nodes
Given the Mining or Woodcutting tab is selected,
When the node picker opens,
Then it lists only that profession's nodes, sorted by hardness and then by name. The chosen
node's header shows its name, HP and hardness.

### GATH-3: Threshold IP is found by search over the formula
Given a usable tool, a node, the player's skill and bonus damage,
When the threshold IP for n hits is computed,
Then it's the smallest whole IP in [0, IP cap] with ⌈HP / damage(IP)⌉ ≤ n (GDAT-6). It
needs no more than ⌈log₂(cap + 1)⌉ + 1 formula calls, relying on GDAT-5. When no IP up to the
cap reaches n, there is no threshold.

### GATH-4: Only usable combos are considered
Given a node, the player's skill and the owned settings,
When the ladder is built,
Then only usable combos are considered. That means each usable tool on its own, plus that
tool with each oil, one oil at most. Tools with too little hardness, or a min skill above the
player's skill, are left out.

### GATH-5: One ladder row per hit count a usable combo achieves
Given the usable combos and their hits,
When the ladder is shown,
Then there is one row per distinct hit count, from most hits to fewest. Each row shows:
- the hit count;
- **Needs IP**: the lowest threshold IP for that count among the usable tools;
- the **cheapest combo** that breaks the node in that many hits or fewer;
- that combo's IP and its surplus over Needs IP, as "(+k)" when k > 0.

### GATH-6: The cheapest combo is the lowest-IP one, ties broken predictably
Given several usable combos that reach a row's hit count,
When the row's combo is chosen,
Then it's the one with the lowest combo IP. Ties go to no oil over an oil, then the
lower-tier oil, then the lower-tier tool, then the lower quality, then the tool id.

### GATH-7: The fewest-hits row is starred
Given a ladder with at least one row,
When it's shown,
Then the row with the fewest hits is marked ★ "Best" and is visible without scrolling on a
desktop viewport.

### GATH-8: The next breakpoint beyond the gear is shown as out of reach
Given a best row with n > 1 hits,
When the ladder is shown,
Then a final row for n − 1 hits shows its Needs IP (from all tools of the profession that
meet the hardness, ignoring skill and owned limits) and reads "out of reach with your gear".
It reads "beyond IP <cap>" when no tool can reach it. No such row appears for n = 1.

### GATH-9: An unbreakable setup explains why
Given no usable combo,
When the node is shown,
Then the ladder is replaced by a message giving the first cause that applies:
- no tool of the profession has hardness ≥ h: "No tool is hard enough (needs hardness h)";
- otherwise, every hard-enough tool needs more skill: "Needs <profession> skill s" (the
  lowest min skill among them);
- otherwise: "None of your owned tools can break this. Turn off Only what I own to see what
  would."

### GATH-10: Numeric inputs are bounded
Given the skill, bonus IP and bonus damage fields,
When a value is entered,
Then skill is a whole number from 0 to `meta.maxSkill`, and bonus IP and bonus damage % are
whole numbers from 0 to 9999. Out-of-range values are clamped and blanks count as 0. Skill
is kept per profession.

### GATH-11: Estimated values are marked
Given the formula or the shown node has `source: "estimate"` (GDAT-3),
When the page is shown,
Then a banner reads "Some values are estimates. Hit counts may differ in game." Each
estimated node HP or hardness carries an "est." marker, with its `note` as a tooltip.

### GATH-12: "Only what I own" limits the combos to ticked items
Given the "Only what I own" toggle, off by default,
When it's on,
Then a checklist shows the current profession's tools and every oil, and only ticked items
form usable combos (GATH-4). Every tool and oil starts unticked. While the toggle is off, the
checklist is hidden and ignored.

### GATH-13: Inputs are remembered in this browser
Given inputs changed in an earlier visit,
When `/gathering` opens in the same browser,
Then the profession, each profession's node and skill, bonus IP, bonus damage %, the owned
toggle and the ticked items are restored. Unknown ids are dropped, and unreadable or missing
storage falls back to the defaults: Mining, the first node, skill 0, no bonuses, toggle off.

### GATH-14: The ladder updates as inputs change, with no network request
Given the page is open,
When any input changes,
Then the ladder updates in the same render, and no request is made to the server.

## Non-functional requirements

### GATH-N1: The optimizer doesn't load the item catalogue
The `/gathering` route's chunks don't include `data/dataset.json`, and the landing page's
static chunks include neither the optimizer nor `data/gathering.json`. This is checked in
`src/bundle.test.ts` ([ADR 0004](../../adr/0004-lazy-load-the-dataset-as-its-own-hashed-chunk.md),
[ADR 0016](../../adr/0016-keep-gathering-values-in-a-hand-curated-module-separate-from.md)).

### GATH-N2: It reads on a phone
At 375 px wide, the inputs stack in one column and no ladder row overflows horizontally.
The combo name wraps under the hit count when it has to.

## Open questions
- **Oils:** one oil per tool, or can they stack? GATH-4 assumes one. Stacking would turn the
  oil choice into a multiset, and GATH-6 would need a cost order for oil sets.
- **Min skill:** is a tool below its min skill unusable (GATH-4 assumes it is), or just
  weaker? If weaker, the formula needs a penalty instead.
- **"Cheapest":** GATH-6 ranks by IP alone. Should it rank by craft cost instead, for example
  preferring a common tool + Oil II over a rare tool at the same IP? That would need recipe
  data from the planner's dataset, which GATH-N1 keeps out.
- **Buffs:** are bonus IP and bonus damage % the right two fields, or do blessings and food
  work differently? This depends on the supplied formula.
- **Random damage:** if damage per hit varies, should rows show guaranteed hits (worst case),
  expected hits, or both? (GDAT open question.)
- **Name** of the tool (see the epic).

## Changelog
- 2026-11-29 — created (draft). UX decisions: node ladder, skill + buffs + owned inputs,
  concrete combos, localStorage only.
