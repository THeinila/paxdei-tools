/** The node ladder (GATH-3..9): for one node, one row per hit count the usable
 * combos achieve, each with its threshold IP and its lowest-IP combo. */
import { damagePerHit, hitsToBreak, skillItemPower, totalItemPower } from "./model.ts";
import type { GatherNode, GatheringData, Oil, Tool } from "./types.ts";

export interface Owned {
  tools: ReadonlySet<string>;
  oils: ReadonlySet<string>;
}

export interface LadderInput {
  data: GatheringData;
  node: GatherNode;
  /** Level plus level buffs (GATH-10). Sets skill IP and gates min skill (GATH-4). */
  effectiveSkill: number;
  /** Damage multiplier for the first hit, 1.00 to 4.00 (GATH-15, GDAT-7). */
  multiplier: number;
  /** "Only what I own" (GATH-12); null when the toggle is off. */
  owned: Owned | null;
}

export interface Combo {
  tool: Tool;
  oil?: Oil;
  /** Total IP (GDAT-6). */
  ip: number;
  parts: { tool: number; oil: number; skill: number };
  hits: number;
}

export interface LadderRow {
  hits: number;
  needsIp: number;
  combo: Combo;
  surplus: number;
}

export type Ladder =
  | {
      kind: "rows";
      rows: LadderRow[];
      /** GATH-8; `cap` is how far the search went (GATH-3). */
      next: { hits: number; needsIp: number | null; cap: number } | null;
    }
  | { kind: "none"; reason: "hardness"; hardness: number }
  | { kind: "none"; reason: "skill"; skill: number }
  | { kind: "none"; reason: "owned" }
  | { kind: "none"; reason: "damage" };

/** GATH-3: the smallest whole total IP in [0, cap] that breaks a node of `hp` in
 * `n` hits or fewer, or null when none does. Binary search, which relies on damage
 * never falling as IP rises (GDAT-5): one call at the cap, then ⌈log₂(cap + 1)⌉. */
export function thresholdIp(
  data: GatheringData,
  hp: number,
  multiplier: number,
  n: number,
  cap: number = data.meta.ipCap,
): number | null {
  const reaches = (ip: number) => {
    const hits = hitsToBreak(hp, damagePerHit(data, ip), multiplier);
    return hits !== null && hits <= n;
  };
  let hi = cap;
  if (!reaches(hi)) return null;
  let lo = 0; // invariant: reaches(hi); every IP below lo doesn't
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (reaches(mid)) hi = mid;
    else lo = mid + 1;
  }
  return hi;
}

const QUALITY_RANK = { common: 0, uncommon: 1, rare: 2 } as const;

/** GATH-6: lowest IP, then no oil, lower-tier oil, lower-tier tool, lower quality, tool id. */
function compareCombos(a: Combo, b: Combo): number {
  return (
    a.ip - b.ip ||
    (a.oil ? 1 : 0) - (b.oil ? 1 : 0) ||
    (a.oil?.tier ?? 0) - (b.oil?.tier ?? 0) ||
    a.tool.tier - b.tool.tier ||
    QUALITY_RANK[a.tool.quality] - QUALITY_RANK[b.tool.quality] ||
    (a.tool.id < b.tool.id ? -1 : a.tool.id > b.tool.id ? 1 : 0)
  );
}

/** GATH-9: why nothing can break the node, checking the causes in order. */
function whyNone(input: LadderInput, ownedBlocked: boolean): Ladder {
  const { data, node, effectiveSkill } = input;
  const hardEnough = data.tools.filter((t) => t.profession === node.profession && t.hardness >= node.hardness);
  if (hardEnough.length === 0) return { kind: "none", reason: "hardness", hardness: node.hardness };
  if (hardEnough.every((t) => t.minSkill > effectiveSkill)) {
    return { kind: "none", reason: "skill", skill: Math.min(...hardEnough.map((t) => t.minSkill)) };
  }
  return ownedBlocked ? { kind: "none", reason: "owned" } : { kind: "none", reason: "damage" };
}

export function buildLadder(input: LadderInput): Ladder {
  const { data, node, effectiveSkill, multiplier, owned } = input;
  const skillIp = skillItemPower(data, effectiveSkill);

  // GATH-4: usable tools, each alone and with each single oil (oils don't stack).
  const canUse = (t: Tool) =>
    t.profession === node.profession && t.hardness >= node.hardness && t.minSkill <= effectiveSkill;
  const usableTools = data.tools.filter(canUse);
  const tools = owned ? usableTools.filter((t) => owned.tools.has(t.id)) : usableTools;
  const oils = owned ? data.oils.filter((o) => owned.oils.has(o.id)) : data.oils;

  const combos: Combo[] = [];
  for (const tool of tools) {
    for (const oil of [undefined, ...oils]) {
      const ip = totalItemPower(data, tool, oil, effectiveSkill);
      const hits = hitsToBreak(node.hp, damagePerHit(data, ip), multiplier);
      if (hits === null) continue;
      combos.push({ tool, oil, ip, hits, parts: { tool: tool.itemPower, oil: oil?.itemPower ?? 0, skill: skillIp } });
    }
  }
  // The owned message is only for "Only what I own" leaving no usable tool (GATH-9);
  // usable owned tools that do no damage get the damage message.
  if (combos.length === 0) return whyNone(input, owned !== null && tools.length === 0 && usableTools.length > 0);

  combos.sort(compareCombos);
  // GATH-3: search at least as far as the strongest usable combo, so every row's
  // threshold exists even when the gear goes past ipCap.
  const cap = Math.max(data.meta.ipCap, ...combos.map((c) => c.ip));
  const counts = [...new Set(combos.map((c) => c.hits))].sort((a, b) => b - a);
  const rows: LadderRow[] = counts.map((hits) => {
    const combo = combos.find((c) => c.hits <= hits)!; // sorted, so the lowest-IP one
    // The combo reaches `hits` at an IP ≤ cap, so a threshold exists.
    const needsIp = thresholdIp(data, node.hp, multiplier, hits, cap)!;
    return { hits, needsIp, combo, surplus: combo.ip - needsIp };
  });

  const best = counts.at(-1)!;
  const next =
    best > 1 ? { hits: best - 1, needsIp: thresholdIp(data, node.hp, multiplier, best - 1, cap), cap } : null;
  return { kind: "rows", rows, next };
}
