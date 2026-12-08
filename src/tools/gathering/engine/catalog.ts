/** What the page offers for a profession: its nodes (GATH-2). */
import type { GatherNode, GatheringData, Profession } from "./types.ts";

/** GATH-2: the profession's nodes, by hardness, then name. */
export function nodesFor(data: GatheringData, profession: Profession): GatherNode[] {
  return data.nodes
    .filter((n) => n.profession === profession)
    .sort((a, b) => a.hardness - b.hardness || a.name.localeCompare(b.name));
}
