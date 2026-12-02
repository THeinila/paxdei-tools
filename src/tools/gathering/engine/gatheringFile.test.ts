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

  it("GDAT-8: nodes are the spec's imported values, all marked community", () => {
    expect(data.nodes.map((n) => [n.id, n.name, n.profession, n.hardness, n.hp])).toEqual([
      ["node_ore_copper", "Copper Deposit", "mining", 0, 60],
      ["node_rock_gneiss", "Gneiss Deposit", "mining", 0, 54],
      ["node_ore_tin", "Tin Deposit", "mining", 0, 30],
      ["node_ore_iron_impure", "Impure Iron Deposit", "mining", 1, 90],
      ["node_rock_limestone", "Limestone Deposit", "mining", 1, 70],
      ["node_ore_iron", "Iron Deposit", "mining", 2, 175],
      ["node_rock_granite", "Granite Deposit", "mining", 3, 440],
      ["node_ore_iron_pure", "Pure Iron Deposit", "mining", 3, 396],
      ["node_tree_beech_sapling_18", "Beech Sapling Tree (18 HP)", "woodcutting", 0, 18],
      ["node_tree_beech_sapling_31", "Beech Sapling Tree (31 HP)", "woodcutting", 0, 31],
      ["node_tree_birch_sapling", "Birch Sapling Tree", "woodcutting", 0, 18],
      ["node_tree_beech_107", "Beech Tree (107 HP)", "woodcutting", 1, 107],
      ["node_tree_beech_77", "Beech Tree (77 HP)", "woodcutting", 1, 77],
      ["node_tree_beech_87", "Beech Tree (87 HP)", "woodcutting", 1, 87],
      ["node_tree_birch_77", "Birch Tree (77 HP)", "woodcutting", 1, 77],
      ["node_tree_birch_87", "Birch Tree (87 HP)", "woodcutting", 1, 87],
      ["node_tree_small_snag_22", "Small Snag Tree (22 HP)", "woodcutting", 1, 22],
      ["node_tree_small_snag_36", "Small Snag Tree (36 HP)", "woodcutting", 1, 36],
      ["node_tree_hawthorn_sapling", "Hawthorn Sapling Tree", "woodcutting", 2, 21],
      ["node_tree_oak_sapling_46", "Oak Sapling Tree (46 HP)", "woodcutting", 2, 46],
      ["node_tree_oak_sapling_67", "Oak Sapling Tree (67 HP)", "woodcutting", 2, 67],
      ["node_tree_old_silver_fir", "Old Silver Fir Tree", "woodcutting", 2, 107],
      ["node_tree_old_twisted_hawthorn", "Old Twisted Hawthorn Tree", "woodcutting", 2, 36],
      ["node_tree_silver_fir_sapling_46", "Silver Fir Sapling Tree (46 HP)", "woodcutting", 2, 46],
      ["node_tree_silver_fir_sapling_67", "Silver Fir Sapling Tree (67 HP)", "woodcutting", 2, 67],
      ["node_tree_silver_fir", "Silver Fir Tree", "woodcutting", 2, 107],
      ["node_tree_small_twisted_hawthorn", "Small Twisted Hawthorn Tree", "woodcutting", 2, 21],
      ["node_tree_snag", "Snag Tree", "woodcutting", 2, 102],
      ["node_tree_twisted_hawthorn", "Twisted Hawthorn Tree", "woodcutting", 2, 36],
      ["node_tree_gloomy_pine_sapling", "Gloomy Pine Sapling Tree", "woodcutting", 3, 41],
      ["node_tree_gloomy_pine", "Gloomy Pine Tree", "woodcutting", 3, 88],
      ["node_tree_gnarled_juniper", "Gnarled Juniper Tree", "woodcutting", 3, 105],
      ["node_tree_hawthorn", "Hawthorn Tree", "woodcutting", 3, 30],
      ["node_tree_juniper_sapling", "Juniper Sapling Tree", "woodcutting", 3, 30],
      ["node_tree_juniper", "Juniper Tree", "woodcutting", 3, 53],
      ["node_tree_oak_117", "Oak Tree (117 HP)", "woodcutting", 3, 117],
      ["node_tree_oak_122", "Oak Tree (122 HP)", "woodcutting", 3, 122],
      ["node_tree_old_gloomy_pine", "Old Gloomy Pine Tree", "woodcutting", 3, 117],
      ["node_tree_old_hawthorn", "Old Hawthorn Tree", "woodcutting", 3, 30],
      ["node_tree_tortured_oak_124", "Tortured Oak Tree (124 HP)", "woodcutting", 4, 124],
      ["node_tree_tortured_oak_131", "Tortured Oak Tree (131 HP)", "woodcutting", 4, 131],
      ["node_tree_tortured_oakling", "Tortured Oakling Tree", "woodcutting", 4, 33],
      ["node_tree_wisptree", "Wisptree Tree", "woodcutting", 4, 131],
      ["node_tree_young_wisptree", "Young Wisptree Tree", "woodcutting", 4, 85],
    ]);
    for (const n of data.nodes) expect(n.source, n.id).toBe("community");
  });

  it("GDAT-8: buffs are the spec's placeholders, all marked placeholder", () => {
    expect(data.buffs.map((b) => [b.id, b.skillBonus, b.damageMultiplierPct ?? 0])).toEqual([
      ["buff_skill_plus_one", 1, 0],
      ["buff_planned_multiplier", 0, 10],
    ]);
    for (const e of data.buffs) expect(e.source, e.id).toBe("placeholder");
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
