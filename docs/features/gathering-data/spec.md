# Gathering data and damage formula
Key: GDAT · Status: Draft · Owner: — · Updated: 2026-12-02

## Story
As a maintainer, I want the tool, oil and node values and the damage formula kept in one
validated, hand-curated file, so that real values can replace placeholders without code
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
  - **oil**: an enchanting consumable that adds Item Power to a tool. A tool carries one oil
    at most; oils don't stack.
  - **node**: a gatherable thing with HP and hardness: an ore vein, a stone, a tree.
  - **buff**: a named effect the player can have active, such as a food or a blessing. It
    has a **slot**, and a player has at most one buff per slot. A buff adds skill levels to
    some professions, and can carry a damage multiplier (planned).
  - **effective skill**: the player's skill level plus the skill bonuses of their selected
    buffs for that profession (GDAT-9).
  - **skill IP**: the Item Power that effective skill adds, from the formula.
  - **total IP**: tool Item Power + oil Item Power + skill IP.
  - **damage multiplier**: the sum of the selected buffs' `damageMultiplierPct`, for a planned
    buff (next game patch, values unknown). It counts as 0 until
    `meta.features.damageMultiplier` is `true`.
  - **formula**: the pair of pure functions `skillItemPower(effectiveSkill, params)` and
    `damage(totalIP, params)`, picked by id in the data file.
  - **provenance**: where a value came from: `in-game`, `datamined`, `community` or
    `placeholder`.

## Scope
In: the shape of `data/gathering.json`, validating it, provenance, the formula registry, the
formula's contract, and the placeholder values the first release ships with.
Out: the UI (GATH). Values are never fetched automatically, and no test contacts an outside
site.

## Facts settled by the owner (2026-11-30)
- Damage per hit is **constant** for a given total IP. There are no random rolls or crits,
  so hits to break is one number.
- Today's buffs **raise skill level**, and skill raises Item Power. A **damage-multiplier**
  buff is planned for the next patch, with unknown values. Both are modelled.
- Oils **don't stack**.
- A tool is **unusable** below its min skill. Min skill is checked against the **base** skill:
  buffs don't count toward it.
- Buffs are a **list of named buffs** in the data file, plus a custom +N skill bonus for buffs
  the data doesn't list yet (GATH-16).
- The normal skill cap is **40**, and buffs **push effective skill past it**. Skill above 40
  still adds Item Power.
- One real buff is known: **+1 skill level**.
- (2026-12-02) **Hardness doesn't affect damage.** It's only the threshold for which tool
  tier can work a node.
- (2026-12-02) In-game observations of damage per hit, the same for mining and woodcutting:

  | IP | 350 | 400 | 450 | 475 | 500 | 575 | 600 | 625 | 650 |
  |---|---|---|---|---|---|---|---|---|---|
  | Damage | 14 | 16 | 17 | 18 | 19 | 22 | 22 | 23 | 24 |

## Acceptance criteria

### GDAT-1: The data file validates against its schema
Given `data/gathering.json`,
When it's loaded,
Then it has:
- `meta`: `updated` (ISO date), `gameVersion` (string), `maxSkill` (positive integer),
  `ipCap` (positive integer) and `features.damageMultiplier` (boolean);
- `formula`: `id` (string) and `params` (an object of numbers);
- `tools[]`: `id`, `name`, `iconPath`, `profession`, `tier`, `quality`
  (`common` | `uncommon` | `rare`), `itemPower`, `hardness` and `minSkill`;
- `oils[]`: `id`, `name`, `iconPath`, `tier` and `itemPower`;
- `buffs[]`: `id`, `name`, `slot` (string), `professions` (a non-empty subset of
  `mining` and `woodcutting`), `skillBonus` (whole number) and optional
  `damageMultiplierPct`;
- `nodes[]`: `id`, `name`, `profession`, `hardness` and `hp` (> 0).

Numbers are finite and ≥ 0. Tool and oil `itemPower` are whole numbers, because the ladder
searches whole IPs (GATH-3). A file that breaks any of these fails validation with a message
naming the entry and the field.

### GDAT-2: Ids are unique, and tool and oil ids exist in the item dataset
Given the data file and `data/dataset.json`,
When the consistency test runs,
Then every tool, oil, node and buff id is unique within its list. Every tool id is an item in the
dataset whose category is `tools/mining` or `tools/woodcutting`, matching its profession.
Every oil id is a dataset item in `materials/enchanting`.

### GDAT-3: Every value carries its provenance
Given any tool, oil, node or buff entry, and the formula,
When it's validated,
Then it has a `source` that is one of `in-game`, `datamined`, `community` or `placeholder`,
and an optional `note`. A missing or unknown `source` fails validation.

### GDAT-4: The formula is chosen by id from a registry
Given `formula.id` names a formula in the registry,
When skill IP or damage is computed,
Then that formula's `skillItemPower` and `damage` are called with `formula.params`. An id not
in the registry fails validation with "unknown formula <id>".

### GDAT-5: Damage and skill IP never fall as their input rises
Given the file's formula,
When `damage` is sampled at every total IP from 0 to `meta.ipCap`, and `skillItemPower` at
every effective skill from 0 to 2 × `meta.maxSkill` (buffs go past the cap, GDAT-9),
Then neither ever decreases as its input rises, `damage(0)` ≥ 0, and `skillItemPower` returns
whole numbers, so total IP is always whole. The ladder search (GATH) depends on this.

### GDAT-6: Total IP is tool + oil + skill IP
Given a tool, an optional oil and an effective skill s,
When total IP is computed,
Then it equals `tool.itemPower` + (`oil.itemPower`, or 0 with no oil) +
`skillItemPower(s)`.

### GDAT-7: Hits to break is HP over damage, rounded up, after the multiplier
Given a node with HP h, a total IP p and a damage multiplier m % (GDAT-9; 0 when the feature
is off),
When hits are computed,
Then d = `damage(p)` × (1 + m / 100), and hits = ⌈h / d⌉ for d > 0. When d ≤ 0, the node is
"can't break" rather than a number or Infinity.

### GDAT-8: The first release ships the listed values, with placeholders marked
Given no verified skill formula or buff values yet,
When the file is built,
Then it holds the values in "Placeholder values" below. The formula params, every buff, and
every tool value not backed by a source are `source: "placeholder"`. Every node is
`source: "community"`, and `meta.features.damageMultiplier` is `false`.

### GDAT-9: Selected buffs add up into effective skill and the multiplier
Given a profession, a base skill s, a selection of buffs with at most one per slot, and a
custom skill bonus c (GATH-16),
When the buff effects are computed,
Then:
- effective skill = s + c + the sum of `skillBonus` over the selected buffs whose
  `professions` include this profession. It isn't capped at `meta.maxSkill`;
- the damage multiplier = the sum of `damageMultiplierPct` over the same buffs, or 0 when
  `meta.features.damageMultiplier` is `false`.

A selection with two buffs in one slot is rejected. The UI never produces one (GATH-16).

## Non-functional requirements

### GDAT-N1: The file stays small
`data/gathering.json` stays under 32 KB raw, so the optimizer route doesn't need its own
loading strategy ([ADR 0004](../../adr/0004-lazy-load-the-dataset-as-its-own-hashed-chunk.md)
for comparison).

### GDAT-N2: The data is hand-edited and never generated
`npm run data` doesn't touch `data/gathering.json`. Editing values needs no code change
([ADR 0016](../../adr/0016-keep-gathering-values-in-a-hand-curated-module-separate-from.md)).

## Placeholder values
> **These are placeholders, not game data.** They exist so development and tests can go
> ahead, and the owner is researching the real values. Rows marked *community* match a public
> source ([research](../../research/gathering-mechanics.md)) but are still unverified. Every
> other number is a guess, and is stored with `source: "placeholder"`.

**meta:** `maxSkill` 40 (the normal cap, from the owner), `ipCap` 2000,
`features.damageMultiplier` false.

**Formula `linear-floor`** (since 2026-12-02; the damage part is fitted to in-game
observations, and the skill part is still a placeholder, so the formula's `source` stays
`placeholder`):
- `damage(p)` = ⌊`baseDamage` + p / `ipPerDamage`⌋, with `baseDamage` = 2.9 and
  `ipPerDamage` = 30: about one damage per 30 IP, rounded down. This is the simplest line
  through all 11 observations above. Any `baseDamage` from 2.84 up to (not including) 3
  fits; 3 itself misses only IP 450 (18, observed 17).
- `skillItemPower(s)` = ⌊`ipPerSkill` × s⌋, with `ipPerSkill` = 2.5 (placeholder). So skill
  40 adds +100, which matches the Q&A's "+100 for relevant skill" and the tooltip's
  "SkillScaling 2.5". Each buffed level past 40 adds 2.5 more.

The first formula, `placeholder-linear` (`min(42, 6 + 0.04 × IP)`), stays in the registry as
a fallback.

**Tools:** the same pattern for pickaxes (`wieldable_tool_mining_pickaxe_t<n>_<q>`) and
chopping axes (`wieldable_tool_woodcutting_axe_t<n>_<q>`), with names from the dataset.

| Tier | Quality | Pickaxe / Axe | Item Power | Hardness | Min skill |
|---|---|---|---|---|---|
| 0 | common | Stone Pickaxe / Gneiss Stone Axe | 30 *community* | 0 | 0 |
| 1 | common | Bronze … | 100 | 1 | 0 |
| 1 | uncommon | Polished Bronze … | 200 | 1 | 0 |
| 1 | rare | Honed Bronze … | 300 | 1 | 0 |
| 2 | common | Iron … | 200 *community* | 2 *community* | 10 *community* |
| 2 | uncommon | Tempered Iron … | 300 | 2 | 10 |
| 2 | rare | Honed Iron … | 400 *community* | 2 | 10 *community* |
| 3 | common | Wrought Iron … | 300 | 3 *community* | 20 |
| 3 | uncommon | Tempered Wrought Iron … | 400 | 3 | 20 |
| 3 | rare | Honed Wrought Iron … | 500 *community* | 3 *community* | 20 |
| 4 | common | Steel … | 400 *community* | 4 *community* | 30 *community* |
| 4 | uncommon | Tempered Steel … | 500 | 4 | 30 |
| 4 | rare | Honed Steel … | 600 *community* | 4 | 30 |

**Buffs:** the +1 buff is real (the owner confirmed it), but its name, slot and professions
are placeholders. The multiplier buff is entirely a placeholder.

| Buff id | Name | Slot | Professions | Skill bonus | Damage multiplier |
|---|---|---|---|---|---|
| `buff_skill_plus_one` | +1 Skill buff (name to be confirmed) | buff | mining, woodcutting | +1 | — |
| `buff_planned_multiplier` | Placeholder Damage Buff (next patch) | multiplier | mining, woodcutting | 0 | 10 % |

The multiplier buff only shows once `meta.features.damageMultiplier` is on (GATH-15). Any
other buff is entered as the custom +N (GATH-16).

**Oils** (Item Power from gaming.tools, *community*): Sanctified Oil +50, II +75, III +100,
IV +125 (`item_enchanting_consumable_tier_1…4`).

**Nodes** (every value *community*: imported once by hand, on 2026-12-02, from the gaming.tools
files `trees.d.json` and `mineables.d.json` dated 2026-08-20). Ids are our own. Source variants
with the same name, hardness and HP are one node, and "(Quarry)" variants merge with the plain
deposit. Where one name has several HPs, the name carries the HP. Silver, aurum and yew have
no nodes in the game (owner, 2026-12-02).

| Profession | Node id | Name | Hardness | HP |
|---|---|---|---|---|
| mining | `node_ore_copper` | Copper Deposit | 0 | 60 |
| mining | `node_rock_gneiss` | Gneiss Deposit | 0 | 54 |
| mining | `node_ore_tin` | Tin Deposit | 0 | 30 |
| mining | `node_ore_iron_impure` | Impure Iron Deposit | 1 | 90 |
| mining | `node_rock_limestone` | Limestone Deposit | 1 | 70 |
| mining | `node_ore_iron` | Iron Deposit | 2 | 175 |
| mining | `node_rock_granite` | Granite Deposit | 3 | 440 |
| mining | `node_ore_iron_pure` | Pure Iron Deposit | 3 | 396 |
| woodcutting | `node_tree_beech_sapling_18` | Beech Sapling Tree (18 HP) | 0 | 18 |
| woodcutting | `node_tree_beech_sapling_31` | Beech Sapling Tree (31 HP) | 0 | 31 |
| woodcutting | `node_tree_birch_sapling` | Birch Sapling Tree | 0 | 18 |
| woodcutting | `node_tree_beech_107` | Beech Tree (107 HP) | 1 | 107 |
| woodcutting | `node_tree_beech_77` | Beech Tree (77 HP) | 1 | 77 |
| woodcutting | `node_tree_beech_87` | Beech Tree (87 HP) | 1 | 87 |
| woodcutting | `node_tree_birch_77` | Birch Tree (77 HP) | 1 | 77 |
| woodcutting | `node_tree_birch_87` | Birch Tree (87 HP) | 1 | 87 |
| woodcutting | `node_tree_small_snag_22` | Small Snag Tree (22 HP) | 1 | 22 |
| woodcutting | `node_tree_small_snag_36` | Small Snag Tree (36 HP) | 1 | 36 |
| woodcutting | `node_tree_hawthorn_sapling` | Hawthorn Sapling Tree | 2 | 21 |
| woodcutting | `node_tree_oak_sapling_46` | Oak Sapling Tree (46 HP) | 2 | 46 |
| woodcutting | `node_tree_oak_sapling_67` | Oak Sapling Tree (67 HP) | 2 | 67 |
| woodcutting | `node_tree_old_silver_fir` | Old Silver Fir Tree | 2 | 107 |
| woodcutting | `node_tree_old_twisted_hawthorn` | Old Twisted Hawthorn Tree | 2 | 36 |
| woodcutting | `node_tree_silver_fir_sapling_46` | Silver Fir Sapling Tree (46 HP) | 2 | 46 |
| woodcutting | `node_tree_silver_fir_sapling_67` | Silver Fir Sapling Tree (67 HP) | 2 | 67 |
| woodcutting | `node_tree_silver_fir` | Silver Fir Tree | 2 | 107 |
| woodcutting | `node_tree_small_twisted_hawthorn` | Small Twisted Hawthorn Tree | 2 | 21 |
| woodcutting | `node_tree_snag` | Snag Tree | 2 | 102 |
| woodcutting | `node_tree_twisted_hawthorn` | Twisted Hawthorn Tree | 2 | 36 |
| woodcutting | `node_tree_gloomy_pine_sapling` | Gloomy Pine Sapling Tree | 3 | 41 |
| woodcutting | `node_tree_gloomy_pine` | Gloomy Pine Tree | 3 | 88 |
| woodcutting | `node_tree_gnarled_juniper` | Gnarled Juniper Tree | 3 | 105 |
| woodcutting | `node_tree_hawthorn` | Hawthorn Tree | 3 | 30 |
| woodcutting | `node_tree_juniper_sapling` | Juniper Sapling Tree | 3 | 30 |
| woodcutting | `node_tree_juniper` | Juniper Tree | 3 | 53 |
| woodcutting | `node_tree_oak_117` | Oak Tree (117 HP) | 3 | 117 |
| woodcutting | `node_tree_oak_122` | Oak Tree (122 HP) | 3 | 122 |
| woodcutting | `node_tree_old_gloomy_pine` | Old Gloomy Pine Tree | 3 | 117 |
| woodcutting | `node_tree_old_hawthorn` | Old Hawthorn Tree | 3 | 30 |
| woodcutting | `node_tree_tortured_oak_124` | Tortured Oak Tree (124 HP) | 4 | 124 |
| woodcutting | `node_tree_tortured_oak_131` | Tortured Oak Tree (131 HP) | 4 | 131 |
| woodcutting | `node_tree_tortured_oakling` | Tortured Oakling Tree | 4 | 33 |
| woodcutting | `node_tree_wisptree` | Wisptree Tree | 4 | 131 |
| woodcutting | `node_tree_young_wisptree` | Young Wisptree Tree | 4 | 85 |

As a check, the Iron Deposit at skill 24 (+60 IP) with an Iron Pickaxe has total IP 260, damage
⌊2.9 + 8.67⌋ = 11 and **16 hits**. With a Honed Wrought Iron Pickaxe + Oil IV it has total
IP 685, damage 25 and **7 hits**.

## Open questions
- **Skill IP:** how effective skill turns into IP. (Settled 2026-12-02: the IP in the
  observations is the total, tool + oil + skill, as GDAT-6 has it.)
- **Node values:** the source files are from 2026-08-20, so a later patch may have changed
  some HPs. Corrections are made by hand. (Settled 2026-12-02: the owner confirmed the list of 44 nodes.)
- **Damage outside IP 350 – 650:** the fit is only checked inside the observed range.
- **The multiplier's form:** GDAT-7 assumes a percentage applied after `damage()`, and
  GDAT-9 adds several multiplier buffs together. If the patch multiplies them, or applies
  them before a damage cap, GDAT-7 and GDAT-9 change.
- **The real buffs:** the +1 buff's name, slot and professions, and any others. Is there a
  hard ceiling on buffed skill? Nothing caps it for now.
- **Node icons:** nodes aren't items in the dataset, so they have no icons. Text-only for
  now.

## Changelog
- 2026-11-29 — created (draft, from the UX decisions of 2026-11-29)
- 2026-11-30 — owner's answers: constant damage from IP; buffs raise skill → IP; planned
  damage multiplier behind a feature flag; oils don't stack; tools are unusable below min
  skill. Formula split into `skillItemPower` and `damage` (GDAT-4, -5, -6, -7). The `estimate`
  provenance was renamed `placeholder`, and the placeholder value tables were added (GDAT-8).
- 2026-11-30 — buffs become a named list with slots (GDAT-1, new GDAT-9, placeholder buffs).
  Min skill checks the base skill.
- 2026-11-30 — the skill cap is 40, and buffs go past it (GDAT-9, `maxSkill` 40, `ipPerSkill`
  2.5). A custom +N bonus joins GDAT-9. The invented buffs were replaced by the confirmed +1
  buff and the planned multiplier buff, and the worked check was recomputed.
- 2026-11-30 — approved. Implementation starts with the placeholder values; real values come later.
- 2026-11-30 — changed after code review, awaiting re-approval: tool and oil Item Power must
  be whole numbers (GDAT-1), and skill IP must be whole (GDAT-5). A fractional IP put a
  combo below its row's whole-number Needs IP.
- 2026-12-02 — the owner supplied damage observations and confirmed that hardness doesn't affect
  damage. The shipped formula is now `linear-floor` (⌊2.9 + IP/30⌋), and the worked check was
  recomputed. This is a data change; no AC changed.
- 2026-12-02 — real node values (GDAT-8): 44 nodes from gaming.tools replace the 14 placeholders,
  marked `community`. Silver, aurum and yew removed. One-time import approved by the owner, who
  confirmed the list. Plans for automatic fetching dropped.
