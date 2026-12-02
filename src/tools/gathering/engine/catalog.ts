/** What the page offers for a profession: its nodes (GATH-2) and its buffs by slot
 * (GATH-15, GATH-16). */
import type { Buff, GatherNode, GatheringData, Profession } from "./types.ts";

/** GATH-2: the profession's nodes, by hardness, then name. */
export function nodesFor(data: GatheringData, profession: Profession): GatherNode[] {
  return data.nodes
    .filter((n) => n.profession === profession)
    .sort((a, b) => a.hardness - b.hardness || a.name.localeCompare(b.name));
}

export interface BuffSlot {
  slot: string;
  buffs: Buff[];
}

/** GATH-15: a buff whose only effect is the planned multiplier waits for the flag. */
function offered(data: GatheringData, b: Buff): boolean {
  const multiplierOnly = (b.damageMultiplierPct ?? 0) > 0 && b.skillBonus === 0;
  return !multiplierOnly || data.meta.features.damageMultiplier;
}

/** GATH-16: one picker per slot that has an offered buff for this profession, in
 * file order. */
export function buffSlotsFor(data: GatheringData, profession: Profession): BuffSlot[] {
  const slots = new Map<string, Buff[]>();
  for (const b of data.buffs) {
    if (!b.professions.includes(profession) || !offered(data, b)) continue;
    slots.set(b.slot, [...(slots.get(b.slot) ?? []), b]);
  }
  return [...slots].map(([slot, buffs]) => ({ slot, buffs }));
}
