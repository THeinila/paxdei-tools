/** Shapes of `data/gathering.json` (GDAT-1) and the values derived from it. */

export type Profession = "mining" | "woodcutting";
export const PROFESSIONS: readonly Profession[] = ["mining", "woodcutting"];

/** Where a value came from (GDAT-3). `placeholder` means invented, pending real data. */
export type Source = "in-game" | "datamined" | "community" | "placeholder";
export const SOURCES: readonly Source[] = ["in-game", "datamined", "community", "placeholder"];

export type Quality = "common" | "uncommon" | "rare";
export const QUALITIES: readonly Quality[] = ["common", "uncommon", "rare"];

export interface Provenance {
  source: Source;
  note?: string;
}

export interface Tool extends Provenance {
  /** The dataset item id, e.g. `wieldable_tool_mining_pickaxe_t2_common`. */
  id: string;
  name: string;
  iconPath: string;
  profession: Profession;
  tier: number;
  quality: Quality;
  itemPower: number;
  hardness: number;
  minSkill: number;
}

export interface Oil extends Provenance {
  id: string;
  name: string;
  iconPath: string;
  tier: number;
  itemPower: number;
}

export interface GatherNode extends Provenance {
  id: string;
  name: string;
  profession: Profession;
  hardness: number;
  hp: number;
}

export interface Buff extends Provenance {
  id: string;
  name: string;
  /** At most one buff per slot can be active (GDAT-9). */
  slot: string;
  professions: Profession[];
  skillBonus: number;
  /** The planned damage-multiplier buff; counts only when the feature is on. */
  damageMultiplierPct?: number;
}

export interface FormulaRef extends Provenance {
  id: string;
  params: Record<string, number>;
}

export interface GatheringData {
  meta: {
    updated: string;
    gameVersion: string;
    /** The normal skill cap. Buffs can take effective skill past it. */
    maxSkill: number;
    /** The highest total Item Power the ladder searches. */
    ipCap: number;
    features: { damageMultiplier: boolean };
  };
  formula: FormulaRef;
  tools: Tool[];
  oils: Oil[];
  nodes: GatherNode[];
  buffs: Buff[];
}
