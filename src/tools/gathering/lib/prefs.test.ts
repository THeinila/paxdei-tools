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
  mining: { nodeId: "ore", skill: 25, buffs: { multiplier: "buff_mult", food: "buff_food" } },
  woodcutting: { nodeId: "tree", skill: 12, buffs: {} },
  ownedOnly: true,
  ownedTools: ["pick_b", "axe_a"],
  ownedOils: ["oil_2"],
};

describe("GATH-10 bounded effective level", () => {
  it("GATH-10: clamps to a whole number in range; blanks count as 0", () => {
    expect(clampInt("25", 40)).toBe(25);
    expect(clampInt("55", 40)).toBe(40);
    expect(clampInt("-3", 40)).toBe(0);
    expect(clampInt("", 40)).toBe(0);
    expect(clampInt("abc", 40)).toBe(0);
    expect(clampInt("12.7", 40)).toBe(12);
    expect(clampInt(undefined, 40)).toBe(0);
  });

  it("GATH-10: a stored level above twice maxSkill is clamped on load, per profession", () => {
    const p = sanitizePrefs(data, { ...changed, mining: { ...changed.mining, skill: 99 } });
    expect(p.mining.skill).toBe(80);
    expect(p.woodcutting.skill).toBe(12);
  });
});

describe("GATH-13 remembered inputs", () => {
  it("GATH-13: everything written is restored", () => {
    writePrefs(changed);
    expect(readPrefs(withMultiplier())).toEqual(changed);
  });

  it("GATH-13: stored under one versioned key", () => {
    writePrefs(changed);
    expect(JSON.parse(localStorage.getItem(PREFS_KEY)!)).toEqual(changed);
  });

  it("GATH-13: defaults are Mining, the first node, level 0, no buffs, toggle off", () => {
    expect(readPrefs(data)).toEqual(defaultPrefs(data));
    expect(defaultPrefs(data)).toEqual({
      profession: "mining",
      mining: { nodeId: "rock", skill: 0, buffs: {} },
      woodcutting: { nodeId: "tree", skill: 0, buffs: {} },
      ownedOnly: false,
      ownedTools: [],
      ownedOils: [],
    });
  });

  it("GATH-13: unknown ids are dropped", () => {
    const p = sanitizePrefs(withMultiplier(), {
      ...changed,
      mining: { ...changed.mining, nodeId: "gone", buffs: { multiplier: "buff_gone", food: "buff_food" } },
      ownedTools: ["pick_b", "pick_gone"],
      ownedOils: ["oil_gone"],
    });
    expect(p.mining.nodeId).toBe("rock"); // back to the first node
    expect(p.mining.buffs).toEqual({ food: "buff_food" });
    expect(p.ownedTools).toEqual(["pick_b"]);
    expect(p.ownedOils).toEqual([]);
  });

  it("GATH-13: a node or buff of the other profession, or in the wrong slot, is dropped", () => {
    const p = sanitizePrefs(withMultiplier(), {
      ...changed,
      woodcutting: { ...changed.woodcutting, nodeId: "ore", buffs: { food: "buff_food", multiplier: "buff_food" } },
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

describe("GATH-13 inputs saved by v1.6.0", () => {
  const old = (skill: number, custom: number, buffs = {}) =>
    sanitizePrefs(data, { profession: "mining", mining: { nodeId: "ore", skill, custom, buffs } }).mining;

  it("GATH-13: skill, custom bonus and the +1 buff become the effective level", () => {
    expect(old(30, 3, { buff: "buff_skill_plus_one" })).toEqual({ nodeId: "ore", skill: 34, buffs: {} });
    expect(old(30, 0).skill).toBe(30);
  });

  it("GATH-13: the carried-over level isn't raised again on the next visit", () => {
    const first = sanitizePrefs(data, { mining: { skill: 30, custom: 3, buffs: { buff: "buff_skill_plus_one" } } });
    writePrefs(first);
    expect(readPrefs(data).mining.skill).toBe(34);
  });
});
