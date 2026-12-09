// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { fixtureData } from "../engine/testFixtures.ts";
import { clampInt, clampMultiplier, defaultPrefs, PREFS_KEY, readPrefs, sanitizePrefs, writePrefs, type GatheringPrefs } from "./prefs.ts";

const data = fixtureData();

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

const changed: GatheringPrefs = {
  profession: "woodcutting",
  mining: { nodeId: "ore", skill: 25, multiplier: 1.5 },
  woodcutting: { nodeId: "tree", skill: 12, multiplier: 1 },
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
    expect(readPrefs(data)).toEqual(changed);
  });

  it("GATH-13: stored under one versioned key", () => {
    writePrefs(changed);
    expect(JSON.parse(localStorage.getItem(PREFS_KEY)!)).toEqual(changed);
  });

  it("GATH-13: defaults are Mining, the first node, level 0, multiplier 1, toggle off", () => {
    expect(readPrefs(data)).toEqual(defaultPrefs(data));
    expect(defaultPrefs(data)).toEqual({
      profession: "mining",
      mining: { nodeId: "rock", skill: 0, multiplier: 1 },
      woodcutting: { nodeId: "tree", skill: 0, multiplier: 1 },
      ownedOnly: false,
      ownedTools: [],
      ownedOils: [],
    });
  });

  it("GATH-13: unknown ids are dropped", () => {
    const p = sanitizePrefs(data, {
      ...changed,
      mining: { ...changed.mining, nodeId: "gone" },
      ownedTools: ["pick_b", "pick_gone"],
      ownedOils: ["oil_gone"],
    });
    expect(p.mining.nodeId).toBe("rock"); // back to the first node
    expect(p.ownedTools).toEqual(["pick_b"]);
    expect(p.ownedOils).toEqual([]);
  });

  it("GATH-13: a node of the other profession is dropped", () => {
    const p = sanitizePrefs(data, {
      ...changed,
      woodcutting: { ...changed.woodcutting, nodeId: "ore" },
    });
    expect(p.woodcutting.nodeId).toBe("tree");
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
    expect(old(30, 3, { buff: "buff_skill_plus_one" })).toEqual({ nodeId: "ore", skill: 34, multiplier: 1 });
    expect(old(30, 0).skill).toBe(30);
  });

  it("GATH-13: the carried-over level isn't raised again on the next visit", () => {
    const first = sanitizePrefs(data, { mining: { skill: 30, custom: 3, buffs: { buff: "buff_skill_plus_one" } } });
    writePrefs(first);
    expect(readPrefs(data).mining.skill).toBe(34);
  });
});

describe("GATH-15 damage multiplier", () => {
  it("GATH-15: 1.00 to 4.00 with 2 decimals, a comma for a point; blank or junk is 1", () => {
    expect(clampMultiplier("1.5")).toBe(1.5);
    expect(clampMultiplier("2,25")).toBe(2.25);
    expect(clampMultiplier("1.234")).toBe(1.23);
    expect(clampMultiplier("1.235")).toBe(1.24);
    expect(clampMultiplier("9")).toBe(4);
    expect(clampMultiplier("0.5")).toBe(1);
    expect(clampMultiplier("")).toBe(1);
    expect(clampMultiplier("abc")).toBe(1);
    expect(clampMultiplier(undefined)).toBe(1);
    expect(clampMultiplier(3.5)).toBe(3.5);
  });

  it("GATH-15: a stored multiplier is cleaned on load, per profession", () => {
    const p = sanitizePrefs(data, { ...changed, mining: { ...changed.mining, multiplier: 9 }, woodcutting: { ...changed.woodcutting, multiplier: "x" } });
    expect(p.mining.multiplier).toBe(4);
    expect(p.woodcutting.multiplier).toBe(1);
  });
});
