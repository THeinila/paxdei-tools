# Gathering data and damage formula
Key: GDAT · Status: Draft · Owner: — · Updated: 2026-11-29

## Story
As a maintainer, I want the tool, oil and node values and the damage formula kept in one
validated, hand-curated file, so that real values can replace estimates without code
changes.

## Context
- Architecture: [architecture.md](../../architecture.md) §3. This adds `data/gathering.json` and
  `src/tools/gathering/engine/`.
- ADRs: [0016](../../adr/0016-keep-gathering-values-in-a-hand-curated-module-separate-from.md) (hand-curated module),
  [0017](../../adr/0017-put-the-damage-formula-behind-one-pure-function-chosen-by-th.md) (pluggable formula)
- Related: [gathering epic](../../epics/gathering/epic.md) #1,
  [research/gathering-mechanics.md](../../research/gathering-mechanics.md). Code (planned):
  `data/gathering.json`, `src/tools/gathering/engine/{data,formulas}.ts`.
- Terms:
  - **profession**: `mining` or `woodcutting`.
  - **tool**: a pickaxe (mining) or chopping axe (woodcutting), identified by its dataset item
    id.
  - **oil**: an enchanting consumable that adds Item Power to a tool.
  - **node**: a gatherable thing with HP and hardness: an ore vein, a stone, a tree.
  - **Item Power (IP)**: the tool's base Item Power plus its oil's bonus plus any bonus Item
    Power the player enters (GATH).
  - **formula**: a pure function from (tool, IP, skill, bonuses) to damage per hit, picked by
    id in the data file.
  - **provenance**: where a value came from: `in-game`, `datamined`, `community` or
    `estimate`.

## Scope
In: the shape of `data/gathering.json`, validating it, provenance, the formula registry, and
the formula's contract.
Out: the UI (GATH), and fetching values automatically (epic, out of scope).

## Acceptance criteria

### GDAT-1: The data file validates against its schema
Given `data/gathering.json`,
When it's loaded,
Then it has:
- `meta`: `updated` (ISO date), `gameVersion` (string) and `maxSkill` (positive integer);
- `formula`: `id` (string) and `params` (an object of numbers);
- `tools[]`: `id`, `name`, `profession`, `tier`, `quality`, `itemPower`, `hardness`,
  `minSkill` and optional per-tool `params` (an object of numbers);
- `oils[]`: `id`, `name` and `itemPower`;
- `nodes[]`: `id`, `name`, `profession`, `hardness` and `hp` (> 0).

A file that breaks any of these fails validation with a message naming the entry and the
field.

### GDAT-2: Ids are unique, and tool and oil ids exist in the item dataset
Given the data file and `data/dataset.json`,
When the consistency test runs,
Then every tool, oil and node id is unique within its list. Every tool id is an item in the
dataset whose category is `tools/mining` or `tools/woodcutting`, matching its profession.
Every oil id is a dataset item in `materials/enchanting`.

### GDAT-3: Every number carries its provenance
Given any tool, oil or node entry, and the formula,
When it's validated,
Then it has a `source` that is one of `in-game`, `datamined`, `community` or `estimate`, and
an optional `note`. A missing or unknown `source` fails validation.

### GDAT-4: The formula is chosen by id from a registry
Given `formula.id` names a formula in the registry,
When damage is computed,
Then that formula's function is called with the tool, IP, skill, bonus damage % and the merged
params (`formula.params`, overridden by `tool.params`). An id not in the registry fails
validation with "unknown formula <id>".

### GDAT-5: Damage never falls as IP or skill rises
Given the file's formula and any tool in it,
When damage is sampled at every IP from 0 to the IP cap in steps of 1, and at every skill
from 0 to `meta.maxSkill`,
Then damage per hit never decreases as IP rises (skill fixed), or as skill rises (IP
fixed). The ladder search (GATH) depends on this.

### GDAT-6: Hits to break is the HP divided by damage, rounded up
Given a node with HP h and a damage per hit d,
When hits are computed,
Then hits = ⌈h / d⌉ for d > 0. When d ≤ 0, the node is "can't break" rather than a number
or Infinity.

### GDAT-7: A placeholder formula ships until the real one is supplied
Given no verified formula yet,
When the file is built,
Then `formula.id` is `placeholder-linear`: damage = `base` + `perItemPower` × IP +
`perSkill` × skill, times (1 + bonus damage % / 100), with its params marked
`source: "estimate"`. The UI shows the estimate banner (GATH-11).

## Non-functional requirements

### GDAT-N1: The file stays small
`data/gathering.json` stays under 32 KB raw, so the optimizer route doesn't need its own
loading strategy ([ADR 0004](../../adr/0004-lazy-load-the-dataset-as-its-own-hashed-chunk.md)
for comparison).

### GDAT-N2: The data is hand-edited and never generated
`npm run data` doesn't touch `data/gathering.json`. Editing values needs no code change
([ADR 0016](../../adr/0016-keep-gathering-values-in-a-hand-curated-module-separate-from.md)).

## Open questions
- **The real formula.** The owner will supply it. It becomes a new registry entry and a new
  `formula.id`, and the placeholder stays as a fallback. Does damage per hit vary randomly?
  If it does, GDAT-6 needs a "guaranteed hits" (from minimum damage) and an "expected hits"
  definition.
- **IP cap** for the GDAT-5 sampling and the GATH-3 search: default 2000 unless the game has
  a known ceiling.
- **Node icons:** nodes aren't items in the dataset, so they have no icons. Text-only for
  now?
- **Tool tiers 0–4 × 3 qualities** gives 15 tools per profession. Should Stone (t0) tools be
  in the data, or are they never worth listing?

## Changelog
- 2026-11-29 — created (draft, from the UX decisions of 2026-11-29)
