/** Small, hand-checkable gathering data for engine and component tests, so tests
 * don't change when `data/gathering.json`'s values do.
 *
 * The formula is `placeholder-linear` with damage = IP / 10 and skill IP = skill,
 * so hits = ⌈10 · HP / IP⌉ and thresholds are easy to work out by hand. */
import type { GatheringData } from "./types.ts";

export function fixtureData(overrides: Partial<GatheringData> = {}): GatheringData {
  const base: GatheringData = {
    meta: {
      updated: "2026-11-30",
      gameVersion: "test",
      maxSkill: 40,
      ipCap: 1000,
      features: { damageMultiplier: false },
    },
    formula: {
      id: "placeholder-linear",
      params: { ipPerSkill: 1, baseDamage: 0, damagePerIp: 0.1, maxDamage: 1000 },
      source: "placeholder",
    },
    tools: [
      { id: "pick_a", name: "Pick A", iconPath: "/i/pick_a.webp", profession: "mining", tier: 1, quality: "common", itemPower: 100, hardness: 1, minSkill: 0, source: "community" },
      { id: "pick_b", name: "Pick B", iconPath: "/i/pick_b.webp", profession: "mining", tier: 2, quality: "common", itemPower: 200, hardness: 2, minSkill: 10, source: "placeholder" },
      { id: "pick_c", name: "Pick C", iconPath: "/i/pick_c.webp", profession: "mining", tier: 2, quality: "rare", itemPower: 300, hardness: 2, minSkill: 20, source: "placeholder" },
      { id: "axe_a", name: "Axe A", iconPath: "/i/axe_a.webp", profession: "woodcutting", tier: 1, quality: "common", itemPower: 100, hardness: 1, minSkill: 0, source: "placeholder" },
    ],
    oils: [
      { id: "oil_1", name: "Oil One", iconPath: "/i/oil_1.webp", tier: 1, itemPower: 50, source: "community" },
      { id: "oil_2", name: "Oil Two", iconPath: "/i/oil_2.webp", tier: 2, itemPower: 100, source: "community" },
    ],
    nodes: [
      { id: "ore", name: "Ore", profession: "mining", hardness: 2, hp: 120, source: "placeholder", note: "guessed HP" },
      { id: "rock", name: "Rock", profession: "mining", hardness: 1, hp: 100, source: "community" },
      { id: "deep", name: "Deep Ore", profession: "mining", hardness: 3, hp: 100, source: "placeholder" },
      { id: "tree", name: "Tree", profession: "woodcutting", hardness: 1, hp: 100, source: "placeholder" },
    ],
    buffs: [
      { id: "buff_plus", name: "Plus Five", slot: "buff", professions: ["mining", "woodcutting"], skillBonus: 5, source: "placeholder" },
      { id: "buff_food", name: "Miner Food", slot: "food", professions: ["mining"], skillBonus: 2, source: "placeholder" },
      { id: "buff_mult", name: "Mighty", slot: "multiplier", professions: ["mining", "woodcutting"], skillBonus: 0, damageMultiplierPct: 50, source: "placeholder" },
    ],
  };
  return { ...base, ...overrides };
}

/** The fixture with the planned damage multiplier switched on. */
export function withMultiplier(data: GatheringData = fixtureData()): GatheringData {
  return { ...data, meta: { ...data.meta, features: { damageMultiplier: true } } };
}

/** A module-shaped wrapper, for swapping `data/gathering.json` in component tests. */
export function gatheringModule(data: GatheringData = fixtureData()) {
  return { default: data };
}
