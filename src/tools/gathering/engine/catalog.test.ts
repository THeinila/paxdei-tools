import { describe, expect, it } from "vitest";
import { buffSlotsFor, nodesFor } from "./catalog.ts";
import { fixtureData, withMultiplier } from "./testFixtures.ts";

const data = fixtureData();

describe("GATH-2 nodes per profession", () => {
  it("GATH-2: lists only the profession's nodes, by hardness then name", () => {
    expect(nodesFor(data, "mining").map((n) => n.id)).toEqual(["rock", "ore", "deep"]);
    expect(nodesFor(data, "woodcutting").map((n) => n.id)).toEqual(["tree"]);
    const twins = fixtureData({
      nodes: [
        { id: "z", name: "Zinc", profession: "mining", hardness: 1, hp: 1, source: "placeholder" },
        { id: "a", name: "Amber", profession: "mining", hardness: 1, hp: 1, source: "placeholder" },
      ],
    });
    expect(nodesFor(twins, "mining").map((n) => n.name)).toEqual(["Amber", "Zinc"]);
  });
});

describe("GATH-15 multiplier buffs behind the feature flag", () => {
  it("GATH-15: no buffs are offered while the feature is off", () => {
    expect(buffSlotsFor(data, "mining")).toEqual([]);
  });

  it("GATH-15: they're offered once it's on", () => {
    expect(buffSlotsFor(withMultiplier(), "mining").map((s) => s.slot)).toEqual(["multiplier", "food"]);
  });
});

describe("GATH-16 buff slots", () => {
  it("GATH-16: one slot per slot name with a buff for this profession, in file order", () => {
    expect(buffSlotsFor(withMultiplier(), "woodcutting")).toEqual([{ slot: "multiplier", buffs: [data.buffs[0]] }]);
    const two = fixtureData({ buffs: [...data.buffs, { ...data.buffs[0]!, id: "buff_mult_b", name: "Mighty B" }] });
    expect(buffSlotsFor(withMultiplier(two), "mining")[0]!.buffs.map((b) => b.id)).toEqual(["buff_mult", "buff_mult_b"]);
  });
});
