/** The optimizer's inputs, remembered in this browser only (ADR 0018, GATH-13).
 * Everything read back is sanitized against the current data file, so a value
 * from an older file, a hand edit or a half-written write can't reach the page. */
import { readKey, writeKey } from "../../planner/lib/storage.ts";
import { buffSlotsFor, nodesFor } from "../engine/catalog.ts";
import { PROFESSIONS, type GatheringData, type Profession } from "../engine/types.ts";

export const PREFS_KEY = "pd.gathering.v1";

/** GATH-10: the effective level field's ceiling. Buffs go past the normal cap. */
export const maxEffectiveLevel = (data: GatheringData): number => 2 * data.meta.maxSkill;

export interface ProfessionPrefs {
  nodeId: string;
  /** The effective level: level plus level buffs (GATH-10). */
  skill: number;
  /** slot → buff id */
  buffs: Record<string, string>;
}

export interface GatheringPrefs {
  profession: Profession;
  mining: ProfessionPrefs;
  woodcutting: ProfessionPrefs;
  ownedOnly: boolean;
  ownedTools: string[];
  ownedOils: string[];
}

/** GATH-10: a whole number in [0, max]; blanks and junk count as 0. */
export function clampInt(value: unknown, max: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number.parseFloat(value) : NaN;
  if (!Number.isFinite(n)) return 0;
  return Math.min(max, Math.max(0, Math.trunc(n)));
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** GATH-13: v1.6.0 saved the base skill, a custom +N (0 to 20) and level buffs apart.
 * Newer saves have neither of the last two, so nothing is added twice. */
function storedLevel(v: Record<string, unknown>): number {
  const plusOne = isObj(v.buffs) && v.buffs.buff === "buff_skill_plus_one" ? 1 : 0;
  return clampInt(v.skill, Number.MAX_SAFE_INTEGER) + clampInt(v.custom, 20) + plusOne;
}

function sanitizeProfession(data: GatheringData, profession: Profession, raw: unknown): ProfessionPrefs {
  const v = isObj(raw) ? raw : {};
  const nodes = nodesFor(data, profession);
  const nodeId = nodes.some((n) => n.id === v.nodeId) ? (v.nodeId as string) : (nodes[0]?.id ?? "");
  const buffs: Record<string, string> = {};
  if (isObj(v.buffs)) {
    for (const { slot, buffs: offered } of buffSlotsFor(data, profession)) {
      const id = v.buffs[slot];
      if (offered.some((b) => b.id === id)) buffs[slot] = id as string;
    }
  }
  return {
    nodeId,
    skill: clampInt(storedLevel(v), maxEffectiveLevel(data)),
    buffs,
  };
}

function knownIds(raw: unknown, known: { id: string }[]): string[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set(known.map((k) => k.id));
  return [...new Set(raw.filter((id): id is string => typeof id === "string" && ids.has(id)))];
}

export function sanitizePrefs(data: GatheringData, raw: unknown): GatheringPrefs {
  const v = isObj(raw) ? raw : {};
  return {
    profession: PROFESSIONS.includes(v.profession as Profession) ? (v.profession as Profession) : "mining",
    mining: sanitizeProfession(data, "mining", v.mining),
    woodcutting: sanitizeProfession(data, "woodcutting", v.woodcutting),
    ownedOnly: v.ownedOnly === true,
    ownedTools: knownIds(v.ownedTools, data.tools),
    ownedOils: knownIds(v.ownedOils, data.oils),
  };
}

/** GATH-13: Mining, the first node, level 0, no buffs, toggle off. */
export function defaultPrefs(data: GatheringData): GatheringPrefs {
  return sanitizePrefs(data, {});
}

export function readPrefs(data: GatheringData): GatheringPrefs {
  const raw = readKey(PREFS_KEY);
  if (!raw) return defaultPrefs(data);
  try {
    return sanitizePrefs(data, JSON.parse(raw));
  } catch {
    return defaultPrefs(data); // corrupt: start over rather than break the page
  }
}

export function writePrefs(prefs: GatheringPrefs): void {
  writeKey(PREFS_KEY, JSON.stringify(prefs));
}
