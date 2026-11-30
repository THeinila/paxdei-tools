import { afterEach, describe, expect, it } from "vitest";
import { formulas } from "./formulas.ts";
import { buildLadder, thresholdIp, type Ladder, type LadderInput } from "./ladder.ts";
import { fixtureData } from "./testFixtures.ts";

// Fixture: damage = IP / 10, skill IP = skill. Ore: HP 120, hardness 2.
// Pick B (IP 200, min skill 10), Pick C (IP 300, min skill 20), Oil One +50, Oil Two +100.
const data = fixtureData();
const node = (id: string) => data.nodes.find((n) => n.id === id)!;

function ladder(over: Partial<LadderInput> = {}): Ladder {
  return buildLadder({
    data,
    node: node("ore"),
    baseSkill: 10,
    effectiveSkill: 10,
    multiplierPct: 0,
    owned: null,
    ...over,
  });
}

function rows(l: Ladder) {
  if (l.kind !== "rows") throw new Error(`expected rows, got ${JSON.stringify(l)}`);
  return l.rows.map((r) => ({
    hits: r.hits,
    needsIp: r.needsIp,
    combo: r.combo.tool.id + (r.combo.oil ? `+${r.combo.oil.id}` : ""),
    ip: r.combo.ip,
    surplus: r.surplus,
  }));
}

afterEach(() => {
  delete formulas["counting"];
});

describe("GATH-3 threshold IP", () => {
  it("GATH-3: is the smallest whole IP that breaks the node in n hits or fewer", () => {
    // ⌈120 / (IP/10)⌉ ≤ n  ⇔  IP ≥ 1200 / n
    expect(thresholdIp(data, 120, 0, 6)).toBe(200);
    expect(thresholdIp(data, 120, 0, 5)).toBe(240);
    expect(thresholdIp(data, 120, 0, 4)).toBe(300);
    expect(thresholdIp(data, 120, 0, 7)).toBe(172); // 1200/7 = 171.4…
  });

  it("GATH-3: the damage multiplier lowers the threshold", () => {
    expect(thresholdIp(data, 120, 50, 4)).toBe(200);
  });

  it("GATH-3: there is no threshold when the cap can't reach n", () => {
    expect(thresholdIp(data, 120, 0, 1)).toBeNull(); // needs IP 1200 > cap 1000
  });

  it("GATH-3: makes at most ⌈log₂(cap + 1)⌉ + 1 damage calls", () => {
    let calls = 0;
    formulas["counting"] = {
      params: [],
      skillItemPower: (s) => s,
      damage: (ip) => {
        calls++;
        return ip / 10;
      },
    };
    const counted = fixtureData({ formula: { id: "counting", params: {}, source: "placeholder" } });
    for (const n of [1, 2, 3, 6, 50]) {
      calls = 0;
      thresholdIp(counted, 120, 0, n);
      expect(calls, `n = ${n}`).toBeLessThanOrEqual(Math.ceil(Math.log2(1000 + 1)) + 1);
    }
  });
});

describe("GATH-4 usable combos", () => {
  it("GATH-4: leaves out tools that are too soft or need more base skill", () => {
    // Pick A is too soft (hardness 1 < 2); Pick C needs skill 20.
    const used = new Set(rows(ladder()).map((r) => r.combo.split("+")[0]));
    expect(used).toEqual(new Set(["pick_b"]));
  });

  it("GATH-4: buffs that lift effective skill past min skill don't unlock a tool", () => {
    const used = new Set(rows(ladder({ baseSkill: 10, effectiveSkill: 25 })).map((r) => r.combo.split("+")[0]));
    expect(used.has("pick_c")).toBe(false);
  });

  it("GATH-4: considers each tool alone and with each single oil", () => {
    // Pick B at skill 10: 210 → 6 hits, +Oil One 260 → 5, +Oil Two 310 → 4.
    expect(rows(ladder()).map((r) => r.combo)).toEqual(["pick_b", "pick_b+oil_1", "pick_b+oil_2"]);
  });

  it("GATH-4: only tools of the node's profession are used", () => {
    expect(rows(ladder({ node: node("tree") })).every((r) => r.combo.startsWith("axe_"))).toBe(true);
  });
});

describe("GATH-5 ladder rows", () => {
  it("GATH-5: one row per hit count, most hits first, with threshold, combo, IP and surplus", () => {
    expect(rows(ladder())).toEqual([
      { hits: 6, needsIp: 200, combo: "pick_b", ip: 210, surplus: 10 },
      { hits: 5, needsIp: 240, combo: "pick_b+oil_1", ip: 260, surplus: 20 },
      { hits: 4, needsIp: 300, combo: "pick_b+oil_2", ip: 310, surplus: 10 },
    ]);
  });

  it("GATH-5: a hit count no combo lands on gets no row", () => {
    // Rock (HP 100, hardness 1) at skill 0: Pick A 100 → 10 hits, +Oil One 150 → 7, +Oil Two 200 → 5.
    expect(rows(ladder({ node: node("rock"), baseSkill: 0, effectiveSkill: 0 })).map((r) => r.hits)).toEqual([10, 7, 5]);
  });

  it("GATH-5: the combo's IP splits into tool, oil and skill parts", () => {
    const l = ladder({ effectiveSkill: 13 });
    if (l.kind !== "rows") throw new Error("rows");
    expect(l.rows.at(-1)!.combo.parts).toEqual({ tool: 200, oil: 100, skill: 13 });
  });
});

describe("GATH-6 lowest-IP combo", () => {
  it("GATH-6: ties go to no oil over an oil", () => {
    // Skill 20: Pick C alone and Pick B + Oil Two are both IP 320 (4 hits).
    const four = rows(ladder({ baseSkill: 20, effectiveSkill: 20 })).find((r) => r.hits === 4)!;
    expect(four.combo).toBe("pick_c");
  });

  it("GATH-6: then the lower-tier oil, then the lower-tier tool, quality and id", () => {
    const base = fixtureData();
    const tied = fixtureData({
      oils: [...base.oils, { id: "oil_1b", name: "Oil One B", iconPath: "/i.webp", tier: 3, itemPower: 50, source: "community" }],
      tools: [
        ...base.tools,
        { id: "pick_d", name: "Pick D", iconPath: "/i.webp", profession: "mining", tier: 3, quality: "common", itemPower: 250, hardness: 2, minSkill: 0, source: "placeholder" },
        { id: "pick_e", name: "Pick E", iconPath: "/i.webp", profession: "mining", tier: 2, quality: "uncommon", itemPower: 250, hardness: 2, minSkill: 0, source: "placeholder" },
        { id: "pick_f", name: "Pick F", iconPath: "/i.webp", profession: "mining", tier: 2, quality: "uncommon", itemPower: 250, hardness: 2, minSkill: 0, source: "placeholder" },
      ],
    });
    const pick = (hits: number) => {
      const l = buildLadder({ data: tied, node: node("ore"), baseSkill: 10, effectiveSkill: 10, multiplierPct: 0, owned: null });
      return rows(l).find((r) => r.hits === hits)!.combo;
    };
    // 5 hits (IP ≥ 240): Pick B + Oil One (260) vs + Oil One B (260, tier 3) vs D/E/F alone (260).
    // No oil wins; among D (tier 3), E and F (tier 2 uncommon): E, by id over F.
    expect(pick(5)).toBe("pick_e");
    // With only oil combos tied, the lower-tier oil wins: Oil One (tier 1) over Oil One B (tier 3).
    const owned = { tools: new Set(["pick_b"]), oils: new Set(["oil_1b", "oil_1"]) };
    const l = buildLadder({ data: tied, node: node("ore"), baseSkill: 10, effectiveSkill: 10, multiplierPct: 0, owned });
    expect(rows(l).find((r) => r.hits === 5)!.combo).toBe("pick_b+oil_1");
  });

  it("GATH-6: with no tie, the lowest IP wins", () => {
    // 6 hits: Pick B (210) beats everything else that reaches 6.
    expect(rows(ladder({ baseSkill: 20, effectiveSkill: 20 })).find((r) => r.hits === 6)!.combo).toBe("pick_b");
  });
});

describe("GATH-7 best row", () => {
  it("GATH-7: the best row is the last row, with the fewest hits", () => {
    const r = rows(ladder({ baseSkill: 20, effectiveSkill: 20 }));
    expect(r.at(-1)!.hits).toBe(Math.min(...r.map((x) => x.hits)));
    expect(r.at(-1)).toMatchObject({ hits: 3, combo: "pick_c+oil_2", ip: 420 });
  });
});

describe("GATH-8 next breakpoint", () => {
  it("GATH-8: shows the threshold for one fewer hit than the best", () => {
    const l = ladder();
    expect(l.kind === "rows" && l.next).toEqual({ hits: 3, needsIp: 400, cap: 1000 });
  });

  it("GATH-8: says beyond the cap when no IP reaches it", () => {
    // Best at skill 20 is 3 hits; 2 hits needs IP 600 ≤ 1000, so lower the cap.
    const capped = fixtureData({ meta: { ...data.meta, ipCap: 500 } });
    const l = buildLadder({ data: capped, node: node("ore"), baseSkill: 20, effectiveSkill: 20, multiplierPct: 0, owned: null });
    expect(l.kind === "rows" && l.next).toEqual({ hits: 2, needsIp: null, cap: 500 });
  });

  it("GATH-3: the search reaches the strongest usable combo even above ipCap", () => {
    // Cap 250, but Pick B + Oil Two is IP 310 (4 hits): its row needs IP 300, not 310.
    const capped = fixtureData({ meta: { ...data.meta, ipCap: 250 } });
    const l = buildLadder({ data: capped, node: node("ore"), baseSkill: 10, effectiveSkill: 10, multiplierPct: 0, owned: null });
    expect(rows(l).at(-1)).toMatchObject({ hits: 4, needsIp: 300, ip: 310, surplus: 10 });
    expect(l.kind === "rows" && l.next).toEqual({ hits: 3, needsIp: null, cap: 310 });
  });

  it("GATH-8: no next row when the best is one hit", () => {
    const l = ladder({ node: { ...node("ore"), hp: 10 } });
    expect(l.kind === "rows" && rows(l).at(-1)!.hits).toBe(1);
    expect(l.kind === "rows" && l.next).toBeNull();
  });
});

describe("GATH-9 unbreakable setups", () => {
  it("GATH-9: no tool hard enough", () => {
    expect(ladder({ node: node("deep") })).toEqual({ kind: "none", reason: "hardness", hardness: 3 });
  });

  it("GATH-9: every hard-enough tool needs more base skill, naming the lowest", () => {
    expect(ladder({ baseSkill: 5, effectiveSkill: 30 })).toEqual({ kind: "none", reason: "skill", skill: 10 });
  });

  it("GATH-9: usable tools that do no damage", () => {
    const harmless = fixtureData({
      formula: { id: "placeholder-linear", params: { ipPerSkill: 1, baseDamage: 0, damagePerIp: 0, maxDamage: 10 }, source: "placeholder" },
    });
    const l = buildLadder({ data: harmless, node: node("ore"), baseSkill: 10, effectiveSkill: 10, multiplierPct: 0, owned: null });
    expect(l).toEqual({ kind: "none", reason: "damage" });
  });

  it("GATH-9: owned tools that are usable but do no damage get the damage message, not the owned one", () => {
    const harmless = fixtureData({
      formula: { id: "placeholder-linear", params: { ipPerSkill: 1, baseDamage: 0, damagePerIp: 0, maxDamage: 10 }, source: "placeholder" },
    });
    const owned = { tools: new Set(["pick_b"]), oils: new Set<string>() };
    const l = buildLadder({ data: harmless, node: node("ore"), baseSkill: 10, effectiveSkill: 10, multiplierPct: 0, owned });
    expect(l).toEqual({ kind: "none", reason: "damage" });
  });

  it("GATH-9: owned tools can't break it", () => {
    const owned = { tools: new Set(["pick_a"]), oils: new Set(["oil_1"]) };
    expect(ladder({ owned })).toEqual({ kind: "none", reason: "owned" });
  });
});

describe("GATH-12 owned items", () => {
  it("GATH-12: only ticked tools and oils form combos", () => {
    const owned = { tools: new Set(["pick_b"]), oils: new Set(["oil_2"]) };
    expect(rows(ladder({ owned })).map((r) => r.combo)).toEqual(["pick_b", "pick_b+oil_2"]);
  });
});
