# 0017. Put the damage formula behind one pure function chosen by the data file
Status: Proposed · Date: 2026-11-29

## Context
How Item Power, skill, tool scaling and buffs combine into damage per hit isn't public. The
owner will supply it later, and it may change with game patches. The ladder (GATH) has to
answer an inverse question: the lowest IP that breaks a node in n hits. Specs: GDAT, GATH.

## Decision
Damage is computed by one pure function,
`damage({ tool, itemPower, skill, bonusDamagePct, params }) → number`, looked up by id in a
registry in `src/tools/gathering/engine/formulas.ts`. `data/gathering.json` chooses the id
and supplies its numeric `params`, which a tool's own `params` can override (GDAT-4).
- Everything else is formula-agnostic: hits = ⌈HP / damage⌉ (GDAT-6), and the ladder finds
  threshold IPs by **binary search** over whole IPs in [0, cap] (GATH-3).
- The search requires damage to be non-decreasing in IP and skill. GDAT-5 checks this for
  the shipped formula and every tool, so a formula that breaks it fails a test instead of
  silently giving wrong thresholds.
- Until the real formula arrives, a `placeholder-linear` formula with `estimate` params ships,
  and the page says so (GDAT-7, GATH-11).

## Consequences
- The supplied formula is one new function plus a data edit. The ladder, the UI and their
  tests don't change. Formula tests can pin in-game observations ("Iron Pickaxe, skill 20,
  Oil I → 21 damage").
- The search costs about 12 formula calls per (tool, hit count) at a cap of 2000. A node
  with 15 tools and about 20 hit counts is about 3,600 calls: negligible.
- A formula with random damage doesn't fit `→ number`. If the game has it, the signature
  becomes `→ { min, max }`, and GDAT-6 and GATH-5 gain a guaranteed and an expected
  definition. That's a change to this ADR.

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
