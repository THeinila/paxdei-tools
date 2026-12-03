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

/** GATH-16: one picker per slot that has a buff for this profession, in file order.
 * GATH-15: none while the damage multiplier is off. */
export function buffSlotsFor(data: GatheringData, profession: Profession): BuffSlot[] {
  if (!data.meta.features.damageMultiplier) return [];
  const slots = new Map<string, Buff[]>();
  for (const b of data.buffs) {
    if (!b.professions.includes(profession)) continue;
    slots.set(b.slot, [...(slots.get(b.slot) ?? []), b]);
  }
  return [...slots].map(([slot, buffs]) => ({ slot, buffs }));
}
