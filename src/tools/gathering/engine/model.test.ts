import { describe, expect, it } from "vitest";
import { getFormula } from "./formulas.ts";
import { damagePerHit, hitsToBreak, skillItemPower, totalItemPower } from "./model.ts";
import { fixtureData } from "./testFixtures.ts";

const data = fixtureData();
const tool = (id: string) => data.tools.find((t) => t.id === id)!;
const oil = (id: string) => data.oils.find((o) => o.id === id)!;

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
    expect(damagePerHit(data, 300)).toBeCloseTo(30);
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
    // A first hit of 20 × 1.13 = 22.6 leaves exactly 20: one more hit, not two.
    expect(hitsToBreak(42.6, 20, 1.13)).toBe(2);
    expect(hitsToBreak(0.3, 0.1)).toBe(3); // 0.3 / 0.1 = 2.9999999999999996
    expect(hitsToBreak(0.7, 0.1)).toBe(7); // 0.7 / 0.1 = 6.999999999999999
  });

  it("GDAT-7: the multiplier applies to the first hit only", () => {
    expect(hitsToBreak(120, 20, 1)).toBe(6); // 20 per hit
    expect(hitsToBreak(120, 20, 1.5)).toBe(6); // 30, then 90 left: 5 more
    expect(hitsToBreak(120, 20, 4)).toBe(3); // 80, then 40 left: 2 more
    expect(hitsToBreak(100, 20, 4)).toBe(2); // 80, then 20 left: 1 more
    expect(hitsToBreak(30, 20, 1.5)).toBe(1); // the first hit breaks it
    expect(hitsToBreak(120, 0, 4)).toBeNull();
  });

  it("GDAT-7: damage per hit comes from the formula alone", () => {
    expect(damagePerHit(data, 200)).toBe(20);
  });
});
