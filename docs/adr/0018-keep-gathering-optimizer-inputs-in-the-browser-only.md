# 0018. Keep Gathering Optimizer inputs in the browser only
Status: Accepted · Date: 2026-11-30

## Context
The optimizer's inputs are profession, node, skill per profession, bonus IP, bonus damage %
and owned tools and oils. They're personal and small, and they change often. The planner
keeps lists on the server so groups can share them
([0007](0007-make-every-list-server-backed.md)), but nothing in the optimizer is
collaborative. The host is a 1/8-OCPU VM ([CAPACITY.md](../CAPACITY.md)). Spec: GATH
(GATH-13, GATH-14). The owner chose localStorage only on 2026-11-29, over URL state.

## Decision
The optimizer stores its inputs in `localStorage` under one versioned key,
`pd.gathering.v1`, and makes no API calls.
- Reads and writes are wrapped in try/catch, like the planner's `storage.ts`. Unreadable or
  missing state falls back to the defaults, and unknown ids are dropped on load (GATH-13).
- Nothing goes in the URL. `/gathering` is the only route.
- There's no `/api/gathering/*` route ([0001](0001-split-the-suite-into-tools-behind-one-registry.md)
  reserves that prefix if one is ever needed).

## Consequences
- The tool adds no server load, no rate-limit budget and no retention work. The only cost is
  serving static chunks.
- Inputs don't follow a player across browsers, and a view can't be sent as a link. If
  players ask for links, adding query-string state is a GATH change that doesn't touch the
  server.
- Bumping the key's version resets everyone's inputs once. A schema change should migrate
  where that's cheap.

## Alternatives considered
- URL query string + localStorage — not chosen. Sharing wasn't wanted for the first release,
  and it adds parsing and history handling.
- Server-backed presets like planner lists — rejected. There's nothing to share or sync, and
  it would add writes to a host sized for the planner.
