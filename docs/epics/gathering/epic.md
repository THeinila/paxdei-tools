# Epic: Gathering Optimizer
Status: Draft · Updated: 2026-11-30

## Goal
A second tool in the suite, next to the Crafting Planner on the landing page. For a mining
or woodcutting node, it tells a player the fewest hits they can break it in with the gear
they have or can make, and the **lowest Item Power** (tool + enchanting oil) that still
reaches that hit count. That way nobody burns a high-tier tool or an expensive oil on a node
a cheaper combination breaks just as fast.

It worked if a player can pick a node, enter their skill, and read off one starred row
(fewest hits, cheapest combo) without knowing the formula. And when someone supplies the
real formula and node values, updating the tool is a data change plus one function.

What's known about the game mechanics, and what isn't, is in
[research/gathering-mechanics.md](../../research/gathering-mechanics.md). The formula and the
node HPs aren't public, so the tool is built general first and filled in with supplied
values.

## Features

### 1. gathering-data · Key: GDAT
Story: As a maintainer, I want the tool, oil and node values and the damage formula kept in one validated, hand-curated file, so that real values can replace placeholders without code changes.
Depends on: —
Spec: [gathering-data](../../features/gathering-data/spec.md)

### 2. gathering-optimizer · Key: GATH
Story: As a player, I want to pick a node and see the fewest hits I can break it in and the cheapest tool and oil that gets there, so that I gather fast without overspending Item Power.
Depends on: gathering-data, platform/tool-suite-shell
Spec: [gathering-optimizer](../../features/gathering-optimizer/spec.md)

### 3. gathering-node-matrix · Key: GMAT (later)
Story: As a player choosing a tool for a whole trip, I want every node of a profession in one table with my hits per node, so that I can pick one tool + oil for a route.
Depends on: gathering-optimizer
Draft ACs:
- GMAT-1: With a tool + oil chosen, every node of its profession is listed with the hits to break it, and the Item Power needed for one fewer hit.

Not in the first release. The 2026-11-29 UX decision chose the node ladder as the main view.
This is the "tool-first" view that was set aside, kept as a candidate.

## Out of scope
- Stamina, durability wear and gathering yield per node.
- Combat Item Power, armour and jewellery.
- Fetching values from gaming.tools automatically. The site doesn't publish node HP. Revisit if
  a data source appears ([ADR 0016](../../adr/0016-keep-gathering-values-in-a-hand-curated-module-separate-from.md)).
- Saving or sharing inputs on the server ([ADR 0018](../../adr/0018-keep-gathering-optimizer-inputs-in-the-browser-only.md)).

## Open questions
- The real formula and node values ([research §5](../../research/gathering-mechanics.md)). The owner is
  researching them. Until then, the first release ships the placeholder values in
  [GDAT](../../features/gathering-data/spec.md#placeholder-values), marked as placeholders in the data and the UI.
- Settled on 2026-11-30: the name stays "Gathering Optimizer".
