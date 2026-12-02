# Gathering mechanics: what is known
Updated: 2026-11-30 · For: [gathering epic](../epics/gathering/epic.md)

This note gathers what public sources say about mining and woodcutting damage in Pax Dei,
as input to the Gathering Optimizer. **No source gives an exact damage formula.**
Every number below is unverified until it's checked in game. The optimizer's data file
([gathering-data spec](../features/gathering-data/spec.md)) labels each value with where it
came from.

## 1. What a hit does

- **Hardness gates use.** A tool can work a node only if the tool's hardness is at least the
  node's hardness. Since a later patch, tooltips show hardness separately from resource
  damage ([Market Square part 3 patch notes](https://playpaxdei.com/en-us/news/patch-notes/market-square-part-3-patch-notes-and-known-issues),
  [MMOPIXEL mining guide](https://www.mmopixel.com/news/pax-dei-1-0-best-beginners-mining-guide)).
- **Skill adds resource damage.** Since Proving Grounds, Mining and Woodcutting levels give a
  "resource damage" bonus ([Proving Grounds patch notes](https://playpaxdei.com/en-us/news/patch-notes/proving-grounds-live),
  [Proving Grounds additional changes](https://playpaxdei.com/en-us/news/game-updates/spotlight-proving-grounds-additional-changes)).
- **Nodes have health.** Since 26 June 2025, gathering XP is "the damage caused as a % of
  the total health of the tree/mineable/carcass"
  ([patch notes 26/6/2025](https://playpaxdei.com/en-us/news/patch-notes/patch-notes-26-6-2025)).
  So nodes have an HP pool, and hits to break = ⌈HP / damage per hit⌉. The HP values
  themselves aren't published.
- **Continuous gathering** runs until stamina runs out or the node breaks. Fewer hits
  therefore means less stamina and less time per node.

## 2. Tool stats (paxdei.gaming.tools, via search snippets)

The site couldn't be fetched from this session, so these come from search-result snippets.
Pages for the same tool sometimes disagree.

| Tool | Quality | Item Power | Hardness | Resource damage | Skill scaling | Min skill |
|---|---|---|---|---|---|---|
| Stone Pickaxe | — | 30 | — | — | — | — |
| Iron Pickaxe | common | 200 (?) | 2 | — | — | 10 |
| Wrought Iron Pickaxe | common | — | 3 | — | — | — |
| Steel Pickaxe | common | 400 | 4 | 6 – 42 | 2.5 | 30 |
| Iron Chopping Axe | common | 200 | 2 | 6 – 42 | — | — |
| Honed Iron Chopping Axe | rare | 400 | — | — | — | 10 |
| Honed Wrought Iron Chopping Axe | rare | 500 | 3 | — | — | — |
| Steel Chopping Axe | common | 400 | 4 | — | — | 35 (recipe) |
| Honed Steel Chopping Axe | rare | 600 | — | — | — | — |

Patterns:
- Item Power looks like **tier base + 100 per quality step** (common → uncommon → rare).
  A developer Q&A describes the same +100 per tier and +100 per quality
  ([Path of the Adventurer Q&A](https://playpaxdei.com/en-us/news/information/path-of-the-adventurer-q-and-a)).
- Every tool shows the same **resource damage range, 6 – 42**. The range is likely the
  output of a function of Item Power and/or skill, not a per-hit random roll. That's
  unconfirmed, and it's the most important open question (§4).
- Tool ids in our dataset (`wieldable_tool_mining_pickaxe_t<n>_<quality>`,
  `wieldable_tool_woodcutting_axe_t<n>_<quality>`) cover tiers 0–4 × common / uncommon /
  rare. The dataset has name, icon, tier and rarity, but no Item Power, hardness or damage.

## 3. Enchanting oils

The Sanctified Oil series raises Item Power permanently, and the official post says it works
on "any gear with Item Power"
([gaming.tools: Sanctified Oil](https://paxdei.gaming.tools/items/item_enchanting_consumable_tier_1),
[Oil III](https://paxdei.gaming.tools/items/item_enchanting_consumable_tier_3),
[Oil IV](https://paxdei.gaming.tools/items/item_enchanting_consumable_tier_4),
[MMOPIXEL enchanting guide](https://www.mmopixel.com/news/pax-dei-1-0-enchanting-guide)).

| Oil | Item id | Item Power |
|---|---|---|
| Sanctified Oil | `item_enchanting_consumable_tier_1` | +50 |
| Sanctified Oil II | `item_enchanting_consumable_tier_2` | +75 |
| Sanctified Oil III | `item_enchanting_consumable_tier_3` | +100 |
| Sanctified Oil IV | `item_enchanting_consumable_tier_4` | +125 |

One player reports that enchanting a pickaxe raised its mining damage from 19 to 21
([もりりん, About Enchanting](https://note.com/hot_llama6960/n/n6c7995832368?hl=en)). That
supports damage being a function of Item Power. The report doesn't say which oil was used.

## 4. Settled by the owner (2026-11-30)
- Damage per hit is **constant** for a given Item Power. There's no random roll, so hits to
  break is one number.
- Today's buffs **raise skill level**, and skill raises Item Power. A damage-multiplier buff
  is planned for the next patch, with unknown values.
- Oils **don't stack**.
- A tool is **unusable** below its min skill, judged on base skill: buffs don't count.
- Buffs are modelled as a list of named buffs (food, blessings, …), one per slot.
- The normal skill cap is **40**, and buffs push effective skill past it. One buff gives
  **+1 level**. Others are entered as a custom +N for now.

## 4b. Damage observations (owner, 2026-12-02)
Damage per hit by IP, the same for mining and woodcutting. Hardness doesn't affect damage; it
only decides which tool tier can work a node.

| IP | 350 | 400 | 450 | 475 | 500 | 575 | 600 | 625 | 650 |
|---|---|---|---|---|---|---|---|---|---|
| Damage | 14 | 16 | 17 | 18 | 19 | 22 | 22 | 23 | 24 |

Fit: **damage = ⌊2.9 + IP / 30⌋**, about one damage per 30 IP, rounded down. It matches all
11 observations. The tooltip's "6 – 42" range doesn't match this, so it is probably not a
per-IP damage range.

## 5. Still unknown (placeholders ship until these are researched)

1. **The damage formula** (answered for damage vs IP in §4b; skill → IP is still unknown): how Item Power, skill and tool scaling combine into damage per hit.
   One unverified forum quote of an old wiki gives "mining ability = skill × 1.5 + hardness +
   enchantment + blessing"
   ([Steam discussion](https://steamcommunity.com/app/1995520/discussions/0/4625854155552990420)).
   It predates the hardness / damage split and is probably stale.
2. **Node HP and hardness** (answered 2026-12-02: one-time import, listed in the
   [gathering-data spec](../features/gathering-data/spec.md#placeholder-values)).
3. **How much IP each skill level adds,** and how much each skill buff adds.
4. **The planned damage multiplier's** size and form.

The placeholder values are tabled in the [gathering-data spec](../features/gathering-data/spec.md#placeholder-values).

The design ([ADR 0017](../adr/0017-put-the-damage-formula-behind-one-pure-function-chosen-by-th.md))
keeps every unknown in the data file or in the formula's two functions. Answering them
changes data and one function, not the UI or the ladder engine.
