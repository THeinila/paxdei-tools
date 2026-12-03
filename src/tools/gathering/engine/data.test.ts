import { describe, expect, it } from "vitest";
import { GatheringDataError, validateGatheringData } from "./data.ts";
import { fixtureData } from "./testFixtures.ts";
import type { GatheringData } from "./types.ts";

/** A deep copy of the fixture, edited by `edit`, as plain JSON. */
function broken(edit: (d: any) => void): unknown {
  const d = JSON.parse(JSON.stringify(fixtureData())) as any;
  edit(d);
  return d;
}

const failsWith = (raw: unknown, message: RegExp) => {
  expect(() => validateGatheringData(raw)).toThrow(GatheringDataError);
  expect(() => validateGatheringData(raw)).toThrow(message);
};

describe("GDAT-1 schema", () => {
  it("GDAT-1: accepts a complete file and returns it unchanged", () => {
    const d = fixtureData();
    expect(validateGatheringData(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });

  it("GDAT-1: names the entry and field of a missing or mistyped value", () => {
    failsWith(broken((d) => delete d.meta.maxSkill), /meta\.maxSkill/);
    failsWith(broken((d) => (d.meta.features.damageMultiplier = "yes")), /meta\.features\.damageMultiplier/);
    failsWith(broken((d) => (d.tools[1].hardness = "2")), /tools\[1\] \(pick_b\)\.hardness/);
    failsWith(broken((d) => (d.tools[0].quality = "epic")), /tools\[0\] \(pick_a\)\.quality/);
    failsWith(broken((d) => (d.tools[0].profession = "fishing")), /tools\[0\] \(pick_a\)\.profession/);
    failsWith(broken((d) => delete d.oils[0].itemPower), /oils\[0\] \(oil_1\)\.itemPower/);
    failsWith(broken((d) => (d.buffs[0].professions = [])), /buffs\[0\] \(buff_mult\)\.professions/);
    failsWith(broken((d) => (d.buffs[1].damageMultiplierPct = "50")), /buffs\[1\] \(buff_food\)\.damageMultiplierPct/);
    failsWith(broken((d) => delete d.buffs[1].damageMultiplierPct), /buffs\[1\] \(buff_food\)\.damageMultiplierPct/);
    failsWith(broken((d) => (d.formula.params.ipPerSkill = "1")), /formula\.params\.ipPerSkill/);
    failsWith(broken((d) => (d.nodes = {})), /nodes/);
  });

  it("GDAT-1: rejects negative and non-finite numbers, and a node HP of 0", () => {
    failsWith(broken((d) => (d.tools[0].itemPower = -1)), /tools\[0\] \(pick_a\)\.itemPower/);
    failsWith(broken((d) => (d.tools[0].minSkill = 1.5)), /tools\[0\] \(pick_a\)\.minSkill/);
    failsWith(broken((d) => (d.tools[0].itemPower = 12.5)), /tools\[0\] \(pick_a\)\.itemPower/);
    failsWith(broken((d) => (d.oils[1].itemPower = 75.5)), /oils\[1\] \(oil_2\)\.itemPower/);
    failsWith(broken((d) => (d.nodes[0].hp = 0)), /nodes\[0\] \(ore\)\.hp/);
    failsWith(broken((d) => (d.meta.ipCap = 0)), /meta\.ipCap/);
    failsWith(broken((d) => (d.formula.params.damagePerIp = null)), /formula\.params\.damagePerIp/);
  });
});

describe("GDAT-2 unique ids", () => {
  it("GDAT-2: rejects a repeated id within a list", () => {
    failsWith(broken((d) => (d.tools[1].id = "pick_a")), /tools: duplicate id pick_a/);
    failsWith(broken((d) => (d.nodes[1].id = "ore")), /nodes: duplicate id ore/);
    failsWith(broken((d) => (d.buffs[1].id = "buff_mult")), /buffs: duplicate id buff_mult/);
    failsWith(broken((d) => (d.oils[1].id = "oil_1")), /oils: duplicate id oil_1/);
  });
});

describe("GDAT-3 provenance", () => {
  it("GDAT-3: every entry and the formula need a known source; a note is optional", () => {
    failsWith(broken((d) => delete d.nodes[0].source), /nodes\[0\] \(ore\)\.source/);
    failsWith(broken((d) => (d.tools[2].source = "guess")), /tools\[2\] \(pick_c\)\.source/);
    failsWith(broken((d) => (d.formula.source = "estimate")), /formula\.source/);
    failsWith(broken((d) => (d.buffs[0].note = 5)), /buffs\[0\] \(buff_mult\)\.note/);
    const ok = validateGatheringData(broken((d) => (d.oils[0].note = "from the tooltip"))) as GatheringData;
    expect(ok.oils[0]!.note).toBe("from the tooltip");
  });
});

describe("GDAT-4 formula registry", () => {
  it("GDAT-4: an unknown formula id fails validation", () => {
    failsWith(broken((d) => (d.formula.id = "made-up")), /unknown formula made-up/);
  });

  it("GDAT-4: a formula's required params must be present", () => {
    failsWith(broken((d) => delete d.formula.params.maxDamage), /formula\.params\.maxDamage/);
  });
});
