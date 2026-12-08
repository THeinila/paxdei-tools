import { describe, expect, it } from "vitest";
import { nodesFor } from "./catalog.ts";
import { fixtureData } from "./testFixtures.ts";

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
