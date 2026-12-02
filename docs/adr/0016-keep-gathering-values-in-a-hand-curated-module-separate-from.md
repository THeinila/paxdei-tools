# 0016. Keep gathering values in a hand-curated module, separate from the dataset
Status: Accepted · Date: 2026-11-30

## Context
The Gathering Optimizer needs, for each tool, its Item Power, hardness, min skill and formula
params. It also needs each oil's Item Power bonus, and each node's HP and hardness. None of
these is in `data/dataset.json`. The upstream recipe file has items and recipes, not combat
or gathering stats. Node HP isn't published anywhere we found
([research](../research/gathering-mechanics.md)), and the owner will supply values by hand. (Update 2026-12-02: node values were
imported once by hand. The decision is unchanged.)

`data/dataset.json` is generated and fully overwritten by `npm run data`, and must never be
hand-edited (scripts/README). It's also about 1.5 MB, and only planner routes may load it
([0004](0004-lazy-load-the-dataset-as-its-own-hashed-chunk.md)). Specs: GDAT, GATH.

## Decision
The gathering values live in `data/gathering.json`, a small hand-edited file that is
committed and reviewed like code.
- The pipeline never reads or writes it. Every value carries its `source` (`in-game`,
  `datamined`, `community`, `placeholder`) and an optional `note` (GDAT-3).
- The file copies each tool's and oil's display name and dataset `iconPath`, so the optimizer
  never loads the item dataset at runtime (GATH-N1). Icons are served from `/icons/` by the
  same `localIconName()`. Tools and oils are dataset items, so `fetch:icons` already downloads
  them.
- A test (GDAT-2) checks that tool and oil ids still exist in `data/dataset.json`, so a
  rename upstream fails in CI instead of leaving a stale entry.
- The optimizer route imports the file statically, inside its own lazy chunk. At under
  32 KB (GDAT-N1), it doesn't need its own chunk.

## Consequences
- Fixing a value is a one-line JSON edit with its provenance next to it, and needs no code
  change.
- Names are kept in two places, so a renamed item shows its old name until the file is
  edited. GDAT-2 catches id changes but not name changes. Comparing names in the same test
  is cheap, and could be added.
- Values go stale silently after a game patch. `meta.gameVersion` and `meta.updated` are
  shown on the page so players can judge.

## Alternatives considered
- Add the fields to `dataset.json` through `datasetRules.ts` — rejected. The pipeline is
  upstream-driven and has no source for node HP, and hand values in rules code would mix
  curation with generated data.
- Scrape gaming.tools tool pages at build time — rejected for now. It covers tools only, not
  nodes, and needs a scraping decision (the roadmap's BIO item raises the same question).
- Load the planner dataset for names and icons — rejected. It costs about 1.5 MB for about 30
  names (0004).
