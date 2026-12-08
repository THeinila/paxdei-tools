# Gathering Optimizer: node ladder
Key: GATH · Status: Implemented · Owner: — · Updated: 2026-12-09

## Story
As a player, I want to pick a node and see the fewest hits I can break it in and the
lowest-Item-Power tool and oil that gets there, so that I gather fast without overspending
Item Power.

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
- Terms (and those in GDAT: effective skill, skill IP, total IP, damage multiplier):
  - **combo**: one tool with no oil or with exactly one oil (oils don't stack). Its IP is the
    total IP (GDAT-6) at the player's effective skill.
  - **usable**: a combo whose tool matches the node's profession, has hardness ≥ the node's
    hardness and min skill ≤ the player's effective skill, and, when "Only what I own" is on,
    whose tool and oil are both ticked as owned.
  - **threshold IP for n hits**: the smallest whole total IP, from 0 to `meta.ipCap`, that
    breaks the node in n hits or fewer (GDAT-7). Damage depends on total IP alone, so it's
    the same for every tool.
  - **ladder**: the table for one node, one row per hit count.
  - **best row**: the ladder row with the fewest hits.

## UX decisions
- 2026-11-29: the main view is the **node ladder**. Inputs are skill, buffs and owned
  tools/oils. Results name **concrete combos**. Inputs are remembered in **localStorage only**.
- 2026-11-30: "cheapest" means **lowest Item Power**. Buffs are picked from a **list of
  named buffs**, one per slot. Today's buffs add skill levels. Buffs carrying the planned
  damage multiplier appear only when `meta.features.damageMultiplier` is on. A tool's
  min skill is checked against the base skill.
- 2026-12-04: one **Effective level** field (level + all level buffs) replaces the skill field,
  the skill buff pickers and the custom +N, so any buff works, stacked or not. The base level is
  no longer known, so min skill is checked against the effective level.
- 2026-12-08: damage buffs are shown. Their value varies from 1x to 4x with 2 decimals, so it's
  a typed **Damage multiplier** field, not a list.
- 2026-12-09: the damage buff has a cooldown, so the multiplier counts for the first hit on
  each node only (GDAT-7).

Shown with an example node of HP 200 and hardness 2 (not a real node), skill 24, no buffs.

```
┌ Mining | Woodcutting ┐
Node  [Example ▾]           HP 200 · Hardness 2
Effective level [ 24 ]  your level + buffs
Damage multiplier [ 1.00 ]
[ ] Only what I own  (tools ☐☐☐ … oils ☐☐☐☐)

Hits │ Needs IP │ Lowest-IP combo                          │ IP
 19  │   243    │ Iron Pickaxe                             │ 260 (+17)
 16  │   303    │ Iron Pickaxe + Sanctified Oil            │ 310 (+7)
 15  │   333    │ Iron Pickaxe + Sanctified Oil II         │ 335 (+2)
 14  │   363    │ Iron Pickaxe + Sanctified Oil IV         │ 385 (+22)
 13  │   393    │ Tempered Iron Pickaxe + Sanctified Oil   │ 410 (+17)
 12  │   423    │ Tempered Iron Pickaxe + Oil II           │ 435 (+12)
 11  │   483    │ Tempered Iron Pickaxe + Oil IV           │ 485 (+2)
 10  │   513    │ Honed Iron Pickaxe + Oil II              │ 535 (+22)
  9  │   603    │ Honed Wrought Iron Pickaxe + Oil I       │ 610 (+7)
★ 8  │   663    │ Honed Wrought Iron Pickaxe + Oil IV      │ 685 (+22)
  7  │   783    │ out of reach with your gear
```
Recomputed on 2026-12-02 with the `linear-floor` damage formula (GDAT-8). No combo lands on exactly 17 or 18 hits, so those rows are absent (GATH-5).

## Scope
In: the `/gathering` route and its landing card, the inputs, the ladder, the best row, the
out-of-reach row, empty states and remembered inputs.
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
Given a node, and the damage multiplier (GATH-15),
When the threshold IP for n hits is computed,
Then it's the smallest whole total IP in [0, cap] with hits ≤ n (GDAT-7), where the cap is
the higher of `meta.ipCap` and the strongest usable combo's IP. It needs no more than
⌈log₂(cap + 1)⌉ + 1 calls to `damage`, relying on GDAT-5. When no IP up to the cap reaches
n, there is no threshold.

### GATH-4: Only usable combos are considered
Given a node, the player's effective skill and the owned settings,
When the ladder is built,
Then only usable combos are considered: each usable tool on its own, plus that tool with
each single oil. Tools with too little hardness, or a min skill above the effective skill,
are left out.

### GATH-5: One ladder row per hit count a usable combo achieves
Given the usable combos and their hits,
When the ladder is shown,
Then there is one row per distinct hit count, from most hits to fewest. Each row shows:
- the hit count;
- **Needs IP**: the threshold IP for that count (GATH-3);
- the **lowest-IP combo** that breaks the node in that many hits or fewer;
- that combo's total IP and its surplus over Needs IP, as "(+k)" when k > 0. A tooltip
  breaks the IP down as tool + oil + skill.

### GATH-6: The lowest-IP combo wins, ties broken predictably
Given several usable combos that reach a row's hit count,
When the row's combo is chosen,
Then it's the one with the lowest total IP. Ties go to no oil over an oil, then the
lower-tier oil, then the lower-tier tool, then the lower quality, then the tool id.

### GATH-7: The fewest-hits row is starred
Given a ladder with at least one row,
When it's shown,
Then the row with the fewest hits is marked ★ "Best". A summary line above the ladder
repeats it as "★ Best: n hits with <combo> (IP p)", so it's visible without scrolling on
any viewport. One hit reads "1 hit", there and in the phone layout.

### GATH-8: The next breakpoint beyond the gear is shown as out of reach
Given a best row with n > 1 hits,
When the ladder is shown,
Then a final row for n − 1 hits shows its Needs IP and reads "out of reach with your gear".
When there's no threshold up to the cap (GATH-3), it reads "beyond IP <cap>" instead. No such row
appears for n = 1.

### GATH-9: An unbreakable setup explains why
Given no usable combo,
When the node is shown,
Then the ladder is replaced by a message giving the first cause that applies:
- no tool of the profession has hardness ≥ h: "No tool is hard enough (needs hardness h)";
- otherwise, every hard-enough tool needs more skill: "Needs <profession> level s" (the
  lowest min skill among them, compared with the effective skill);
- otherwise, when "Only what I own" leaves no usable tool: "None of your owned tools can break
  this. Turn off Only what I own to see what would.";
- otherwise (every usable combo does zero damage, which a supplied formula could do): "No
  usable tool does any damage to this."

### GATH-10: Effective level is one bounded input
Given the "Effective level" field, with the hint "your level + buffs",
When a value is entered,
Then it's used as the effective skill (GDAT), and it's a whole number from 0 to
2 × `meta.maxSkill` (80: twice the normal cap, because buffs go past it). Out-of-range values
are clamped, and a blank counts as 0. It's kept per profession. There is no other field for
skill or skill buffs.

### ~~GATH-11~~: Placeholder values are marked (withdrawn)
Withdrawn 2026-12-02 by the owner; replaced by GATH-17.

### GATH-12: "Only what I own" limits the combos to ticked items
Given the "Only what I own" toggle, off by default,
When it's on,
Then a checklist shows the current profession's tools and every oil, and only ticked items
form usable combos (GATH-4). Every tool and oil starts unticked. While the toggle is off, the
checklist is hidden and ignored.

### GATH-13: Inputs are remembered in this browser
Given inputs changed in an earlier visit,
When `/gathering` opens in the same browser,
Then the profession, and for each profession its node, effective level and damage
multiplier, plus the owned toggle and the ticked items, are restored. Unknown ids are dropped,
and unreadable or missing storage falls back to the defaults: Mining, the first node,
level 0, multiplier 1.00, toggle off. Inputs saved by v1.6.0 are carried over: the effective level is
the saved skill plus the saved custom bonus, plus 1 when the "+1 skill buffs" buff was picked.

### GATH-14: The ladder updates as inputs change, with no network request
Given the page is open,
When any input changes,
Then the ladder updates in the same render, and no request is made to the server.

### GATH-15: The damage multiplier is a typed number
Given the "Damage multiplier" field, with no hint,
When a value is typed,
Then it's the damage multiplier for the first hit on the node (GDAT-7): a number from 1.00
to 4.00 with at most 2 decimals. A comma works as the decimal point. Out-of-range values are clamped, extra
decimals are rounded, and a blank or unreadable value counts as 1.00. The ladder follows each
keystroke that reads as a number. Leaving the field shows the value used, with 2 decimals.
It's kept per profession.

### ~~GATH-16~~: Multiplier buffs are picked by name, one per slot (withdrawn)
Withdrawn 2026-12-08 by the owner; the multiplier is typed in instead (GATH-15).

### GATH-17: Values are shown without provenance labels
Given a formula, tool, oil or node of any `source` (GDAT-3),
When the page is shown,
Then no banner or label says "placeholder" or "unverified", and the footer shows only the date
the data was updated. The `source` stays in the data file.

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
- **Base level and min skill:** a player whose level is under a tool's min skill, but whose
  effective level isn't, is shown a tool they can't use. This follows from having one field.
- **The field's ceiling:** 80 (twice the normal cap) is a guess.
- **Multiplier per profession:** the multiplier is kept per profession, in case a buff only
  helps one.

## Changelog
- 2026-11-29 — created (draft). UX decisions: node ladder, skill + buffs + owned inputs,
  concrete combos, localStorage only.
- 2026-11-30 — owner's answers. Damage depends on total IP only, so the threshold is the
  same for every tool (GATH-3, -5). Buffs are entered as a skill buff instead of bonus IP
  (GATH-10). The damage multiplier field sits behind a feature flag (GATH-15). One oil per
  combo (GATH-4). "Cheapest" means lowest IP (GATH-6). Tools below min skill are unusable
  (GATH-4). The name stays "Gathering Optimizer". "Estimate" was renamed "placeholder", and
  `community` values get an "unverified" marker (GATH-11).
- 2026-11-30 — min skill checks the base skill (GATH-4, -9). The skill-buff and multiplier
  fields were replaced by named buff pickers, one per slot (GATH-10, -13, -15, new GATH-16).
- 2026-11-30 — the skill cap is 40 and buffs go past it (GATH-10). A custom +N skill field was
  added (GATH-13, -16). The example ladder was recomputed with `ipPerSkill` 2.5.
- 2026-11-30 — approved. Implementation starts with the placeholder values; real values come later.
- 2026-11-30 — changed during implementation, awaiting re-approval. GATH-7 gains a summary line
  above the ladder: a table's last row can't be guaranteed on screen, but a line above it
  can. GATH-9 gains a fourth cause, zero damage, which the ladder engine has to handle
  anyway.
- 2026-11-30 — changed after code review, awaiting re-approval: the threshold search reaches at
  least the strongest usable combo's IP (GATH-3, GATH-8), so a combo above `meta.ipCap` no
  longer shows its own IP as Needs IP.
- 2026-12-02 — at the owner's request, the placeholder and unverified labels and the banner are
  gone (GATH-11 withdrawn, new GATH-17, GATH-16 no longer marks buffs).
- 2026-12-03 — one hit reads "1 hit" (GATH-7).
- 2026-12-03 — every change above approved by the owner. Implemented, and released in v1.6.0.
- 2026-12-04 — at the owner's request, one Effective level field replaces the skill, skill buff
  and custom +N inputs (GATH-10, -13, -15, -16). Min skill is checked against it (GATH-4, -9).
  Approved by the owner on 2026-12-04.
- 2026-12-08 — at the owner's request, damage buffs are shown as a typed Damage multiplier,
  1.00 to 4.00 (GATH-3, -13, -15, -17). GATH-16 (buff pickers) is withdrawn. Approved by the
  owner on 2026-12-08.
- 2026-12-09 — at the owner's request, the multiplier counts for the first hit only (GATH-15,
  GDAT-7). Approved by the owner on 2026-12-09.
