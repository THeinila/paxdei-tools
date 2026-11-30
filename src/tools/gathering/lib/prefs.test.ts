// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { fixtureData, withMultiplier } from "../engine/testFixtures.ts";
import { clampInt, defaultPrefs, PREFS_KEY, readPrefs, sanitizePrefs, writePrefs, type GatheringPrefs } from "./prefs.ts";

const data = fixtureData();

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

const changed: GatheringPrefs = {
  profession: "woodcutting",
  mining: { nodeId: "ore", skill: 25, buffs: { buff: "buff_plus", food: "buff_food" }, custom: 3 },
  woodcutting: { nodeId: "tree", skill: 12, buffs: {}, custom: 0 },
  ownedOnly: true,
  ownedTools: ["pick_b", "axe_a"],
  ownedOils: ["oil_2"],
};

describe("GATH-10 bounded skill", () => {
  it("GATH-10: clamps to a whole number in range; blanks count as 0", () => {
    expect(clampInt("25", 40)).toBe(25);
    expect(clampInt("55", 40)).toBe(40);
    expect(clampInt("-3", 40)).toBe(0);
    expect(clampInt("", 40)).toBe(0);
    expect(clampInt("abc", 40)).toBe(0);
    expect(clampInt("12.7", 40)).toBe(12);
    expect(clampInt(undefined, 40)).toBe(0);
  });

  it("GATH-10: a stored skill above maxSkill is clamped on load, per profession", () => {
    const p = sanitizePrefs(data, { ...changed, mining: { ...changed.mining, skill: 99 } });
    expect(p.mining.skill).toBe(40);
    expect(p.woodcutting.skill).toBe(12);
  });
});

describe("GATH-13 remembered inputs", () => {
  it("GATH-13: everything written is restored", () => {
    writePrefs(changed);
    expect(readPrefs(data)).toEqual(changed);
  });

  it("GATH-13: stored under one versioned key", () => {
    writePrefs(changed);
    expect(JSON.parse(localStorage.getItem(PREFS_KEY)!)).toEqual(changed);
  });

  it("GATH-13: defaults are Mining, the first node, skill 0, no buffs, custom +0, toggle off", () => {
    expect(readPrefs(data)).toEqual(defaultPrefs(data));
    expect(defaultPrefs(data)).toEqual({
      profession: "mining",
      mining: { nodeId: "rock", skill: 0, buffs: {}, custom: 0 },
      woodcutting: { nodeId: "tree", skill: 0, buffs: {}, custom: 0 },
      ownedOnly: false,
      ownedTools: [],
      ownedOils: [],
    });
  });

  it("GATH-13: unknown ids are dropped", () => {
    const p = sanitizePrefs(data, {
      ...changed,
      mining: { ...changed.mining, nodeId: "gone", buffs: { buff: "buff_gone", food: "buff_food" } },
      ownedTools: ["pick_b", "pick_gone"],
      ownedOils: ["oil_gone"],
    });
    expect(p.mining.nodeId).toBe("rock"); // back to the first node
    expect(p.mining.buffs).toEqual({ food: "buff_food" });
    expect(p.ownedTools).toEqual(["pick_b"]);
    expect(p.ownedOils).toEqual([]);
  });

  it("GATH-13: a node or buff of the other profession, or in the wrong slot, is dropped", () => {
    const p = sanitizePrefs(data, {
      ...changed,
      woodcutting: { ...changed.woodcutting, nodeId: "ore", buffs: { food: "buff_food", buff: "buff_food" } },
    });
    expect(p.woodcutting.nodeId).toBe("tree");
    expect(p.woodcutting.buffs).toEqual({});
  });

  it("GATH-13: a hidden multiplier buff isn't restored while the feature is off", () => {
    const stored = { ...changed, mining: { ...changed.mining, buffs: { multiplier: "buff_mult" } } };
    expect(sanitizePrefs(data, stored).mining.buffs).toEqual({});
    expect(sanitizePrefs(withMultiplier(), stored).mining.buffs).toEqual({ multiplier: "buff_mult" });
  });

  it("GATH-13: corrupt, wrongly shaped or unreadable storage falls back to the defaults", () => {
    localStorage.setItem(PREFS_KEY, "{not json");
    expect(readPrefs(data)).toEqual(defaultPrefs(data));
    localStorage.setItem(PREFS_KEY, JSON.stringify([1, 2]));
    expect(readPrefs(data)).toEqual(defaultPrefs(data));
    localStorage.setItem(PREFS_KEY, JSON.stringify({ profession: "fishing", mining: "x", ownedOnly: "yes" }));
    expect(readPrefs(data)).toEqual(defaultPrefs(data));
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(readPrefs(data)).toEqual(defaultPrefs(data));
  });
});

describe("GATH-16 custom bonus", () => {
  it("GATH-16: the custom bonus is a whole number from 0 to 20, kept per profession", () => {
    const p = sanitizePrefs(data, { ...changed, mining: { ...changed.mining, custom: 35 }, woodcutting: { ...changed.woodcutting, custom: 4 } });
    expect(p.mining.custom).toBe(20);
    expect(p.woodcutting.custom).toBe(4);
  });
});
