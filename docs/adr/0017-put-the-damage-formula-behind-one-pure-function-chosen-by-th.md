# 0017. Put the damage formula behind one pure function chosen by the data file
Status: Accepted · Date: 2026-11-30

## Context
How Item Power, skill, tool scaling and buffs combine into damage per hit isn't public. The
owner will supply it later, and it may change with game patches. The ladder (GATH) has to
answer an inverse question: the lowest IP that breaks a node in n hits. Specs: GDAT, GATH.

## Decision
The game model, as the owner confirmed on 2026-11-30, is this: damage per hit is a
deterministic function of total Item Power. Skill (raised by today's buffs) adds Item Power,
and a planned damage-multiplier buff scales damage. So a formula is two pure functions,
looked up by id in a registry in `src/tools/gathering/engine/formulas.ts`:
- `skillItemPower(effectiveSkill, params) → number`
- `damage(totalItemPower, params) → number`

`data/gathering.json` chooses the id and supplies its numeric `params` (GDAT-4).
- Everything else is formula-agnostic. Total IP = tool + oil + skill IP (GDAT-6). Hits =
  ⌈HP / (damage × (1 + multiplier %/100))⌉ (GDAT-7). The ladder finds threshold IPs by
  **binary search** over whole IPs in [0, `ipCap`] (GATH-3).
- Damage depends on total IP alone, so a node's threshold for n hits is the same for every
  tool. The ladder computes each threshold once per node, and tools only decide which combos
  reach it.
- The search requires `damage` and `skillItemPower` to be non-decreasing. GDAT-5 checks this
  for the shipped formula, so a formula that breaks it fails a test instead of silently
  giving wrong thresholds.
- The multiplier is applied by the engine, outside the formula, and sits behind
  `meta.features.damageMultiplier` until the patch ships (GDAT-7, GATH-15).
- Since 2026-12-02 the shipped formula is `linear-floor`, with damage fitted to in-game
  observations. Before that, a `placeholder-linear` formula with `placeholder` params
  shipped. Skill IP is still a placeholder, and the page says so (GDAT-8, GATH-11).

## Consequences
- The supplied formula is one new registry entry plus a data edit. The ladder, the UI and
  their tests don't change. Formula tests can pin in-game observations ("Iron Pickaxe, skill
  20, Oil I → 21 damage").
- The search costs about 12 `damage` calls per hit count at a cap of 2000, per node, not per
  tool: negligible.
- If the patch's multiplier turns out to be additive, or applies before a damage cap, the
  multiplier moves inside `damage` as a parameter. That's a change to this ADR and GDAT-7.
- A per-tool modifier (for example the tooltip's "SkillScaling") would need per-tool params,
  and thresholds would become per tool. The search handles that at about 15× the calls, still
  negligible.

## Alternatives considered
- Solve each formula's inverse analytically — rejected. It needs new inverse algebra for every
  formula, and breaks for piecewise or rounded formulas. The search works for any monotone
  formula.
- Evaluate a formula expression string from the data file — rejected. It needs an expression
  parser, or `eval`, which the CSP forbids
  ([0012](0012-set-security-headers-in-the-app-with-a-strict-same-origin-cs.md)). Formulas change
  rarely enough that code is fine.
- Precompute ladders at build time — rejected. Ladders depend on skill, buffs and owned items,
  so they'd have to be computed per input combination.
