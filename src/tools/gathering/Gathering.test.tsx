// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppShell from "../../shell/AppShell.tsx";
import Home from "../../shell/Home.tsx";
import { tools } from "../registry.tsx";
import { fixtureData } from "./engine/testFixtures.ts";
import type { GatheringData } from "./engine/types.ts";
import { GatheringView } from "./Gathering.tsx";
import { PREFS_KEY } from "./lib/prefs.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

// Fixture: damage = IP / 10, skill IP = skill. Mining nodes: Rock (h1, HP 100), Ore (h2, HP 120),
// Deep Ore (h3). Pick A (IP 100, h1), Pick B (200, h2, skill 10), Pick C (300, h2, skill 20).
function open(data: GatheringData = fixtureData()) {
  return render(<GatheringView data={data} />);
}

const select = (name: string) => screen.getByRole("combobox", { name }) as HTMLSelectElement;
const input = (name: string) => screen.getByRole("spinbutton", { name }) as HTMLInputElement;
const choose = (name: string, value: string) => fireEvent.change(select(name), { target: { value } });
const type = (name: string, value: string) => fireEvent.change(input(name), { target: { value } });
const multiplier = () => screen.getByRole("textbox", { name: "Damage multiplier" }) as HTMLInputElement;
const typeMultiplier = (value: string) => fireEvent.change(multiplier(), { target: { value } });
const ladderRows = () =>
  [...document.querySelectorAll(".gath-ladder tbody tr")].map((tr) =>
    [...tr.querySelectorAll("td")].map((td) => td.textContent!.trim()),
  );

/** Ore at skill 10: Pick B 210 (6 hits), + Oil One 260 (5), + Oil Two 310 (4). */
function openOreAtSkill10(data?: GatheringData) {
  open(data);
  choose("Node", "ore");
  type("Effective level", "10");
}

describe("GATH-1 landing page", () => {
  it("GATH-1: a Gathering Optimizer card links to /gathering, and the header links to it", () => {
    render(
      <MemoryRouter>
        <AppShell />
        <Home />
      </MemoryRouter>,
    );
    const entry = tools.find((t) => t.id === "gathering")!;
    expect(entry.path).toBe("/gathering");
    const card = within(document.querySelector(".tool-grid") as HTMLElement).getByRole("link", { name: /Gathering Optimizer/ });
    expect(card.getAttribute("href")).toBe("/gathering");
    expect(card.textContent).toContain(`v${entry.version}`);
    const header = document.querySelector(".site-header") as HTMLElement;
    expect(within(header).getByRole("link", { name: "Gathering Optimizer" }).getAttribute("href")).toBe("/gathering");
    // Next to the Crafting Planner.
    expect(tools.map((t) => t.id)).toEqual(["planner", "gathering"]);
  });
});

describe("GATH-2 profession and node", () => {
  it("GATH-2: the node picker lists the selected profession's nodes by hardness, then name", () => {
    open();
    expect(screen.getByRole("button", { name: "Mining" }).getAttribute("aria-pressed")).toBe("true");
    expect([...select("Node").options].map((o) => o.text)).toEqual(["Rock", "Ore", "Deep Ore"]);
    fireEvent.click(screen.getByRole("button", { name: "Woodcutting" }));
    expect([...select("Node").options].map((o) => o.text)).toEqual(["Tree"]);
  });

  it("GATH-2: the node header shows its name, HP and hardness", () => {
    open();
    choose("Node", "ore");
    const facts = document.querySelector(".gath-node") as HTMLElement;
    expect(facts.textContent).toContain("Ore");
    expect(facts.textContent).toContain("HP 120");
    expect(facts.textContent).toContain("Hardness 2");
  });
});

describe("GATH-5 ladder table", () => {
  it("GATH-5: one row per hit count with Needs IP, the combo, its IP and surplus", () => {
    openOreAtSkill10();
    expect(ladderRows()).toEqual([
      ["6", "200", "Pick B", "210 (+10)"],
      ["5", "240", "Pick B + Oil One", "260 (+20)"],
      ["★ 4 Best", "300", "Pick B + Oil Two", "310 (+10)"],
      ["3", "400", "out of reach with your gear"],
    ]);
  });

  it("GATH-5: the IP cell's tooltip breaks it down into tool, oil and skill", () => {
    openOreAtSkill10();
    const ip = document.querySelectorAll(".gath-ladder tbody tr")[1]!.querySelector(".gath-ip") as HTMLElement;
    expect(ip.getAttribute("title")).toBe("tool 200 + oil 50 + skill 10");
  });
});

describe("GATH-7 best row", () => {
  it("GATH-7: the fewest-hits row is marked ★ Best and summarised above the ladder", () => {
    openOreAtSkill10();
    const best = document.querySelector(".gath-ladder tr.best") as HTMLElement;
    expect(best.textContent).toContain("★");
    expect(best.textContent).toContain("Best");
    const summary = document.querySelector(".gath-best") as HTMLElement;
    expect(summary.textContent).toBe("★ Best: 4 hits with Pick B + Oil Two (IP 310)");
    // The summary comes before the table, so it shows without scrolling.
    expect(summary.compareDocumentPosition(document.querySelector(".gath-ladder")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("GATH-7 singular", () => {
  it("GATH-7: one hit reads 1 hit, in the summary and in the phone layout", () => {
    const d = fixtureData();
    openOreAtSkill10({ ...d, nodes: d.nodes.map((n) => (n.id === "ore" ? { ...n, hp: 1 } : n)) });
    expect(document.querySelector(".gath-best")!.textContent).toMatch(/^★ Best: 1 hit with /);
    expect(document.querySelector(".gath-ladder tr.best .gath-hits")!.className).toContain("one");
    const css = readFileSync(join(import.meta.dirname, "../../styles.css"), "utf8").replace(/\s+/g, " ");
    expect(css).toContain('.gath-hits.one::after { content: " hit"; }');
  });
});

describe("GATH-8 out of reach", () => {
  it("GATH-8: reads beyond IP <cap> when nothing up to the cap reaches it", () => {
    const d = fixtureData();
    openOreAtSkill10({ ...d, meta: { ...d.meta, ipCap: 350 } });
    expect(ladderRows().at(-1)).toEqual(["3", "—", "beyond IP 350"]);
  });

  it("GATH-8: the cap shown is the strongest combo's IP when the gear goes past ipCap", () => {
    const d = fixtureData();
    openOreAtSkill10({ ...d, meta: { ...d.meta, ipCap: 250 } });
    expect(ladderRows().at(-2)!.slice(0, 2)).toEqual(["★ 4 Best", "300"]);
    expect(ladderRows().at(-1)).toEqual(["3", "—", "beyond IP 310"]);
  });
});

describe("GATH-9 unbreakable", () => {
  it("GATH-9: no tool hard enough", () => {
    open();
    choose("Node", "deep");
    expect(screen.getByText("No tool is hard enough (needs hardness 3)")).toBeTruthy();
    expect(document.querySelector(".gath-ladder")).toBeNull();
  });

  it("GATH-9: effective level too low", () => {
    open();
    choose("Node", "ore");
    type("Effective level", "9");
    expect(screen.getByText("Needs mining level 10")).toBeTruthy();
    type("Effective level", "10");
    expect(screen.queryByText("Needs mining level 10")).toBeNull();
  });

  it("GATH-9: usable tools that do no damage", () => {
    const d = fixtureData();
    open({ ...d, formula: { ...d.formula, params: { ...d.formula.params, damagePerIp: 0 } } });
    choose("Node", "ore");
    type("Effective level", "10");
    expect(screen.getByText("No usable tool does any damage to this.")).toBeTruthy();
  });

  it("GATH-9: none of the owned tools", () => {
    openOreAtSkill10();
    fireEvent.click(screen.getByRole("checkbox", { name: "Only what I own" }));
    expect(
      screen.getByText("None of your owned tools can break this. Turn off Only what I own to see what would."),
    ).toBeTruthy();
  });
});

describe("GATH-10 effective level input", () => {
  it("GATH-10: the level is clamped to 0…twice maxSkill and a blank counts as 0", () => {
    open();
    type("Effective level", "95");
    expect(input("Effective level").value).toBe("80");
    expect(input("Effective level").max).toBe("80");
    type("Effective level", "");
    expect(input("Effective level").value).toBe("0");
  });

  it("GATH-10: it's the only skill input, with a hint that buffs are included", () => {
    open();
    expect(screen.getAllByRole("spinbutton")).toEqual([input("Effective level")]);
    expect(screen.getAllByRole("combobox")).toEqual([select("Node")]);
    expect(screen.getByText("your level + buffs")).toBeTruthy();
  });

  it("GATH-10: a level past the normal cap sets the skill IP", () => {
    open();
    choose("Node", "ore");
    type("Effective level", "47");
    expect(document.querySelector(".gath-ip")!.getAttribute("title")).toContain("+ skill 47");
  });

  it("GATH-10: the level is kept per profession", () => {
    open();
    type("Effective level", "12");
    fireEvent.click(screen.getByRole("button", { name: "Woodcutting" }));
    expect(input("Effective level").value).toBe("0");
    fireEvent.click(screen.getByRole("button", { name: "Mining" }));
    expect(input("Effective level").value).toBe("12");
  });
});

describe("GATH-17 no provenance labels", () => {
  it("GATH-17: no banner or label for placeholder or community values, and the footer shows only the date", () => {
    const d = fixtureData();
    const { container } = open({ ...d, meta: { ...d.meta, gameVersion: "placeholder version" } });
    for (const node of ["ore", "rock"]) { // placeholder, community
      choose("Node", node);
      typeMultiplier("2");
      expect(container.textContent).not.toMatch(/placeholder|unverified/i);
    }
    expect(screen.getByText(`Data updated ${d.meta.updated}`)).toBeTruthy();
  });
});

describe("GATH-12 owned items", () => {
  it("GATH-12: off by default; when on, a checklist of the profession's tools and every oil, all unticked", () => {
    openOreAtSkill10();
    expect(document.querySelector(".gath-owned")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Only what I own" }));
    const owned = document.querySelector(".gath-owned") as HTMLElement;
    const boxes = within(owned).getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.map((b) => b.labels![0]!.textContent)).toEqual(["Pick A", "Pick B", "Pick C", "Oil One", "Oil Two"]);
    expect(boxes.every((b) => !b.checked)).toBe(true);
  });

  it("GATH-12: only ticked items form combos, and turning it off ignores the list", () => {
    openOreAtSkill10();
    fireEvent.click(screen.getByRole("checkbox", { name: "Only what I own" }));
    const owned = within(document.querySelector(".gath-owned") as HTMLElement);
    fireEvent.click(owned.getByRole("checkbox", { name: "Pick B" }));
    fireEvent.click(owned.getByRole("checkbox", { name: "Oil Two" }));
    expect(ladderRows().map((r) => r[2])).toEqual(["Pick B", "Pick B + Oil Two", "out of reach with your gear"]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Only what I own" }));
    expect(document.querySelector(".gath-owned")).toBeNull();
    expect(ladderRows()).toHaveLength(4);
  });
});

describe("GATH-13 remembered inputs", () => {
  it("GATH-13: inputs survive leaving and reopening the page", () => {
    const first = open();
    choose("Node", "ore");
    type("Effective level", "25");
    typeMultiplier("1.75");
    fireEvent.click(screen.getByRole("checkbox", { name: "Only what I own" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Pick C" }));
    fireEvent.click(screen.getByRole("button", { name: "Woodcutting" }));
    first.unmount();

    open();
    expect(screen.getByRole("button", { name: "Woodcutting" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Mining" }));
    expect(select("Node").value).toBe("ore");
    expect(input("Effective level").value).toBe("25");
    expect(multiplier().value).toBe("1.75");
    expect((screen.getByRole("checkbox", { name: "Pick C" }) as HTMLInputElement).checked).toBe(true);
    expect(localStorage.getItem(PREFS_KEY)).not.toBeNull();
  });
});

describe("GATH-14 live updates", () => {
  it("GATH-14: the ladder updates in the same render, with no request", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    openOreAtSkill10();
    expect(ladderRows()[0]![0]).toBe("6");
    act(() => type("Effective level", "20"));
    expect(ladderRows().at(-2)![2]).toBe("Pick C + Oil Two"); // best at skill 20
    fireEvent.click(screen.getByRole("button", { name: "Woodcutting" }));
    type("Effective level", "5");
    typeMultiplier("2");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("GATH-15 damage multiplier", () => {
  it("GATH-15: a typed field starting at 1.00, with no hint and no buff pickers", () => {
    open();
    expect(multiplier().value).toBe("1.00");
    expect(multiplier().getAttribute("inputmode")).toBe("decimal");
    expect(screen.queryByText("1.00 to 4.00")).toBeNull();
    expect(screen.queryByRole("combobox", { name: /buff/i })).toBeNull();
  });

  it("GATH-15: the multiplier boosts the first hit only, as it's typed, with a comma or a point", () => {
    openOreAtSkill10();
    typeMultiplier("1.5");
    // n hits need 1.5d + (n − 1)d ≥ 120, so d ≥ 120 / (n + 0.5); the combos keep their hit
    // counts (6, 5, 4), but every row needs less IP.
    expect(ladderRows().map((r) => r.slice(0, 2))).toEqual([["6", "185"], ["5", "219"], ["★ 4 Best", "267"], ["3", "343"]]);
    typeMultiplier("2,5");
    // ×2.5: Pick B (d 21) does 52.5, then 4 more → 5; + Oil One (26) → 4; + Oil Two (31) → 3.
    expect(ladderRows().map((r) => r[0])).toEqual(["5", "4", "★ 3 Best", "2"]);
    expect(multiplier().value).toBe("2,5"); // what was typed stays while typing
  });

  it("GATH-15: leaving the field shows the value used: clamped, rounded, blank as 1.00", () => {
    open();
    for (const [typed, shown] of [["9", "4.00"], ["0.5", "1.00"], ["1.234", "1.23"], ["", "1.00"], ["abc", "1.00"], ["3,1", "3.10"]]) {
      typeMultiplier(typed!);
      fireEvent.blur(multiplier());
      expect(multiplier().value, typed).toBe(shown);
    }
  });

  it("GATH-15: it's kept per profession", () => {
    open();
    typeMultiplier("2");
    fireEvent.blur(multiplier());
    fireEvent.click(screen.getByRole("button", { name: "Woodcutting" }));
    expect(multiplier().value).toBe("1.00");
    fireEvent.click(screen.getByRole("button", { name: "Mining" }));
    expect(multiplier().value).toBe("2.00");
  });
});

describe("GATH-N2 phone layout", () => {
  it("GATH-N2: below 640 px the inputs stack and ladder rows wrap instead of overflowing", () => {
    const css = readFileSync(join(import.meta.dirname, "../../styles.css"), "utf8").replace(/\s+/g, " ");
    const mobile = css.slice(css.indexOf("@media (max-width: 640px)"));
    expect(mobile).toMatch(/\.gath-inputs \{[^}]*flex-direction: column/);
    expect(mobile).toMatch(/\.gath-ladder tr \{[^}]*display: grid/);
    expect(mobile).toMatch(/\.gath-ladder \.gath-combo \{[^}]*grid-column: 1 \/ -1/);
    expect(mobile).toMatch(/\.gath-ladder thead \{[^}]*display: none/);
  });
});
