import { describe, expect, it } from "vitest";
import { getFormula } from "./formulas.ts";
import { buffEffects, damagePerHit, hitsToBreak, skillItemPower, totalItemPower } from "./model.ts";
import { fixtureData, withMultiplier } from "./testFixtures.ts";

const data = fixtureData();
const tool = (id: string) => data.tools.find((t) => t.id === id)!;
const oil = (id: string) => data.oils.find((o) => o.id === id)!;
const buff = (id: string) => data.buffs.find((b) => b.id === id)!;

describe("GDAT-4 formula dispatch", () => {
  it("GDAT-4: skill IP and damage come from the data file's formula and params", () => {
    const linear = getFormula("placeholder-linear")!;
    const p = { ipPerSkill: 2.5, baseDamage: 6, damagePerIp: 0.04, maxDamage: 42 };
    expect(linear.skillItemPower(24, p)).toBe(60);
    expect(linear.skillItemPower(25, p)).toBe(62); // ⌊62.5⌋
    expect(linear.damage(260, p)).toBeCloseTo(16.4);
    expect(linear.damage(2000, p)).toBe(42); // capped
    // The fixture's params (ipPerSkill 1, damage = IP/10) flow through the model.
    expect(skillItemPower(data, 24)).toBe(24);
    expect(damagePerHit(data, 300, 0)).toBeCloseTo(30);
  });
});

describe("GDAT-4 linear-floor formula", () => {
  it("GDAT-4: linear-floor reproduces the in-game damage observations", () => {
    const f = getFormula("linear-floor")!;
    const p = { baseDamage: 2.9, ipPerDamage: 30, ipPerSkill: 2.5 };
    // Observed by the owner on 2026-12-02 (woodcutting, then mining). Hardness plays no part.
    const observed: [number, number][] = [
      [350, 14], [400, 16], [475, 18], [500, 19], [575, 22],
      [400, 16], [450, 17], [500, 19], [600, 22], [625, 23], [650, 24],
    ];
    for (const [ip, damage] of observed) expect(f.damage(ip, p), `IP ${ip}`).toBe(damage);
    expect(f.skillItemPower(24, p)).toBe(60);
  });
});

describe("GDAT-6 total IP", () => {
  it("GDAT-6: total IP is tool + oil + skill IP", () => {
    expect(totalItemPower(data, tool("pick_b"), undefined, 10)).toBe(210);
    expect(totalItemPower(data, tool("pick_b"), oil("oil_2"), 10)).toBe(310);
    expect(totalItemPower(data, tool("pick_a"), oil("oil_1"), 0)).toBe(150);
  });
});

describe("GDAT-7 hits to break", () => {
  it("GDAT-7: hits is HP over damage, rounded up", () => {
    expect(hitsToBreak(120, 21)).toBe(6);
    expect(hitsToBreak(120, 24)).toBe(5);
    expect(hitsToBreak(120, 120)).toBe(1);
    expect(hitsToBreak(120, 500)).toBe(1);
  });

  it("GDAT-7: zero or negative damage can't break the node", () => {
    expect(hitsToBreak(120, 0)).toBeNull();
    expect(hitsToBreak(120, -3)).toBeNull();
  });

  it("GDAT-7: an exact division isn't rounded up by floating-point error", () => {
    // Damage 20 × 1.13 is exactly 22.6, and 113 / 22.6 is exactly 5 hits.
    const on = withMultiplier();
    expect(hitsToBreak(113, damagePerHit(on, 200, 13))).toBe(5);
    expect(hitsToBreak(0.3, 0.1)).toBe(3); // 0.3 / 0.1 = 2.9999999999999996
    expect(hitsToBreak(0.7, 0.1)).toBe(7); // 0.7 / 0.1 = 6.999999999999999
  });

  it("GDAT-7: the damage multiplier applies after the formula", () => {
    expect(damagePerHit(data, 200, 50)).toBeCloseTo(30);
    expect(damagePerHit(data, 200, 0)).toBeCloseTo(20);
  });
});

describe("GDAT-9 buff effects", () => {
  it("GDAT-9: skill bonuses of buffs for this profession and the custom bonus add to base skill", () => {
    expect(buffEffects(data, "mining", 10, [buff("buff_plus"), buff("buff_food")], 3).effectiveSkill).toBe(20);
    // Miner Food doesn't apply to woodcutting.
    expect(buffEffects(data, "woodcutting", 10, [buff("buff_plus"), buff("buff_food")], 0).effectiveSkill).toBe(15);
    expect(buffEffects(data, "mining", 10, [], 0)).toEqual({ effectiveSkill: 10, multiplierPct: 0 });
  });

  it("GDAT-9: effective skill isn't capped at maxSkill", () => {
    expect(buffEffects(data, "mining", 40, [buff("buff_plus")], 4).effectiveSkill).toBe(49);
  });

  it("GDAT-9: multipliers add up when the feature is on, and count as 0 when it's off", () => {
    expect(buffEffects(data, "mining", 0, [buff("buff_mult")], 0).multiplierPct).toBe(0);
    const on = withMultiplier();
    expect(buffEffects(on, "mining", 0, [buff("buff_mult")], 0).multiplierPct).toBe(50);
    const second = { ...buff("buff_mult"), id: "buff_mult_2", slot: "tonic", damageMultiplierPct: 10 };
    expect(buffEffects(on, "mining", 0, [buff("buff_mult"), second], 0).multiplierPct).toBe(60);
  });

  it("GDAT-9: two buffs in one slot are rejected", () => {
    const rival = { ...buff("buff_plus"), id: "buff_plus_2" };
    expect(() => buffEffects(data, "mining", 0, [buff("buff_plus"), rival], 0)).toThrow(/slot buff/);
  });
});
