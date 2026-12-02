/** Checks of the real, hand-curated `data/gathering.json` (GDAT-2, -5, -8, -N1, -N2).
 * Unlike the other engine tests, these read the real files on purpose: they guard the
 * file's consistency with the item dataset and the placeholder values the spec lists. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import dataset from "../../../../data/dataset.json" with { type: "json" };
import raw from "../../../../data/gathering.json" with { type: "json" };
import { validateGatheringData } from "./data.ts";
import { getFormula } from "./formulas.ts";
import type { Quality } from "./types.ts";

const fileUrl = new URL("../../../../data/gathering.json", import.meta.url);
const data = validateGatheringData(raw);
const items = (dataset as unknown as { items: Record<string, { categories: string[] }> }).items;

describe("GDAT-2 ids exist in the item dataset", () => {
  it("GDAT-2: every tool is a dataset tool of its profession, and every oil a dataset enchanting item", () => {
    for (const t of data.tools) {
      expect(items[t.id], t.id).toBeDefined();
      expect(items[t.id]!.categories, t.id).toContain(`tools/${t.profession}`);
    }
    for (const o of data.oils) {
      expect(items[o.id], o.id).toBeDefined();
      expect(items[o.id]!.categories, o.id).toContain("materials/enchanting");
    }
  });
});

describe("GDAT-5 monotone formula", () => {
  it("GDAT-5: damage and skill IP never fall as their input rises, damage(0) ≥ 0, and skill IP is whole", () => {
    const f = getFormula(data.formula.id)!;
    const p = data.formula.params;
    expect(f.damage(0, p)).toBeGreaterThanOrEqual(0);
    for (let ip = 1; ip <= data.meta.ipCap; ip++) {
      expect(f.damage(ip, p) >= f.damage(ip - 1, p), `damage at IP ${ip}`).toBe(true);
    }
    for (let s = 1; s <= 2 * data.meta.maxSkill; s++) {
      expect(f.skillItemPower(s, p) >= f.skillItemPower(s - 1, p), `skill IP at ${s}`).toBe(true);
      expect(Number.isInteger(f.skillItemPower(s, p)), `skill IP at ${s} is whole`).toBe(true);
    }
  });
});

describe("GDAT-8 placeholder values", () => {
  it("GDAT-8: meta and the linear-floor formula match the spec", () => {
    expect(data.meta).toMatchObject({ maxSkill: 40, ipCap: 2000, features: { damageMultiplier: false } });
    expect(data.formula).toMatchObject({
      id: "linear-floor",
      params: { baseDamage: 2.9, ipPerDamage: 30, ipPerSkill: 2.5 },
      source: "placeholder", // skill IP is still a placeholder
    });
  });

  it("GDAT-8: 13 tools per profession follow the tier and quality pattern", () => {
    const step: Record<Quality, number> = { common: 0, uncommon: 1, rare: 2 };
    for (const prof of ["mining", "woodcutting"] as const) {
      const tools = data.tools.filter((t) => t.profession === prof);
      expect(tools).toHaveLength(13);
      for (const t of tools) {
        expect(t.itemPower, t.id).toBe(t.tier === 0 ? 30 : 100 * t.tier + 100 * step[t.quality]);
        expect(t.hardness, t.id).toBe(t.tier);
        expect(t.minSkill, t.id).toBe([0, 0, 10, 20, 30][t.tier]);
      }
    }
  });

  it("GDAT-8: oils add 50, 75, 100 and 125", () => {
    expect(data.oils.map((o) => [o.id, o.itemPower])).toEqual([
      ["item_enchanting_consumable_tier_1", 50],
      ["item_enchanting_consumable_tier_2", 75],
      ["item_enchanting_consumable_tier_3", 100],
      ["item_enchanting_consumable_tier_4", 125],
    ]);
  });

  it("GDAT-8: nodes and buffs are the spec's placeholders, all marked placeholder", () => {
    expect(data.nodes.map((n) => [n.id, n.profession, n.hardness, n.hp])).toEqual([
      ["node_rock_limestone", "mining", 0, 80],
      ["node_rock_granite", "mining", 1, 120],
      ["node_ore_copper", "mining", 1, 120],
      ["node_ore_tin", "mining", 1, 120],
      ["node_ore_iron_impure", "mining", 1, 150],
      ["node_ore_iron", "mining", 2, 200],
      ["node_ore_silver", "mining", 3, 260],
      ["node_ore_iron_pure", "mining", 3, 280],
      ["node_ore_gold", "mining", 4, 350],
      ["node_tree_birch", "woodcutting", 0, 100],
      ["node_tree_beech", "woodcutting", 1, 160],
      ["node_tree_oak", "woodcutting", 2, 240],
      ["node_tree_hawthorn", "woodcutting", 3, 320],
      ["node_tree_yew", "woodcutting", 4, 420],
    ]);
    expect(data.buffs.map((b) => [b.id, b.skillBonus, b.damageMultiplierPct ?? 0])).toEqual([
      ["buff_skill_plus_one", 1, 0],
      ["buff_planned_multiplier", 0, 10],
    ]);
    for (const e of [...data.nodes, ...data.buffs]) expect(e.source, e.id).toBe("placeholder");
  });

  it("GDAT-8: a tool is marked community only when every value in it has a source", () => {
    const sourced = new Set(["wieldable_tool_mining_pickaxe_t0_common", "wieldable_tool_mining_pickaxe_t2_common",
      "wieldable_tool_mining_pickaxe_t4_common", "wieldable_tool_woodcutting_axe_t0_common"]);
    for (const t of data.tools) {
      expect(t.source, t.id).toBe(sourced.has(t.id) ? "community" : "placeholder");
    }
  });
});

describe("GDAT-N1 file size", () => {
  it("GDAT-N1: data/gathering.json stays under 32 KB", () => {
    expect(statSync(fileUrl).size).toBeLessThan(32 * 1024);
  });
});

describe("GDAT-N2 hand-edited data", () => {
  it("GDAT-N2: no data-pipeline script reads or writes data/gathering.json", () => {
    const scripts = fileURLToPath(new URL("../../../../scripts/", import.meta.url));
    for (const f of readdirSync(scripts).filter((n) => /\.(ts|mjs)$/.test(n))) {
      expect(readFileSync(scripts + f, "utf8"), f).not.toContain("gathering");
    }
  });
});
