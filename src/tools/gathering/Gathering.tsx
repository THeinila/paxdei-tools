/** The Gathering Optimizer page (GATH): pick a node, enter skill and buffs, and read
 * the ladder of hit counts with the lowest-IP tool + oil for each. Everything is
 * computed in the browser from `data/gathering.json`; nothing is sent anywhere
 * (ADR 0018). */
import { useEffect, useMemo, useState } from "react";
import raw from "../../../data/gathering.json";
import { tools as registry } from "../registry.tsx";
import { buffSlotsFor, nodesFor } from "./engine/catalog.ts";
import { validateGatheringData } from "./engine/data.ts";
import { buildLadder, type Combo, type Ladder } from "./engine/ladder.ts";
import { buffEffects } from "./engine/model.ts";
import type { Buff, GatheringData, Profession, Provenance } from "./engine/types.ts";
import {
  clampInt,
  MAX_CUSTOM_BONUS,
  readPrefs,
  writePrefs,
  type GatheringPrefs,
  type ProfessionPrefs,
} from "./lib/prefs.ts";

const PROFESSION_LABEL: Record<Profession, string> = { mining: "Mining", woodcutting: "Woodcutting" };

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const comboName = (c: Combo) => c.tool.name + (c.oil ? ` + ${c.oil.name}` : "");

/** GATH-11: "placeholder" or "unverified" next to a value, with its note as a tooltip. */
function Marker({ of }: { of: Provenance }) {
  if (of.source !== "placeholder" && of.source !== "community") return null;
  return (
    <span className={`gath-marker ${of.source}`} title={of.note}>
      {of.source === "placeholder" ? "placeholder" : "unverified"}
    </span>
  );
}

/** GATH-16: "+5 skill", "+10 % damage". */
function buffEffect(b: Buff): string {
  const parts: string[] = [];
  if (b.skillBonus > 0) parts.push(`+${b.skillBonus} skill`);
  if ((b.damageMultiplierPct ?? 0) > 0) parts.push(`+${b.damageMultiplierPct} % damage`);
  return parts.join(", ");
}

/** GATH-9: why nothing can break the node. */
function noneMessage(l: Extract<Ladder, { kind: "none" }>, profession: Profession): string {
  switch (l.reason) {
    case "hardness":
      return `No tool is hard enough (needs hardness ${l.hardness})`;
    case "skill":
      return `Needs ${profession} skill ${l.skill}`;
    case "owned":
      return "None of your owned tools can break this. Turn off Only what I own to see what would.";
    case "damage":
      return "No usable tool does any damage to this.";
  }
}

function LadderView({ ladder, profession, ipCap }: { ladder: Ladder; profession: Profession; ipCap: number }) {
  if (ladder.kind === "none") return <p className="gath-none">{noneMessage(ladder, profession)}</p>;
  const best = ladder.rows.at(-1)!;
  return (
    <>
      {/* GATH-7: the best row, repeated above the ladder so it shows without scrolling. */}
      <p className="gath-best">
        ★ Best: {best.hits} hits with {comboName(best.combo)} (IP {best.combo.ip})
      </p>
      <table className="gath-ladder">
        <thead>
          <tr>
            <th>Hits</th>
            <th>Needs IP</th>
            <th>Lowest-IP combo</th>
            <th>IP</th>
          </tr>
        </thead>
        <tbody>
          {ladder.rows.map((r) => {
            const isBest = r === best;
            const { tool, oil, skill } = r.combo.parts;
            return (
              <tr key={r.hits} className={isBest ? "best" : undefined}>
                <td className="gath-hits">
                  {isBest ? (
                    <>
                      ★ {r.hits} <span className="gath-best-tag">Best</span>
                    </>
                  ) : (
                    r.hits
                  )}
                </td>
                <td className="gath-needs">{r.needsIp}</td>
                <td className="gath-combo">{comboName(r.combo)}</td>
                <td className="gath-ip" title={`tool ${tool} + oil ${oil} + skill ${skill}`}>
                  {r.combo.ip}
                  {r.surplus > 0 ? ` (+${r.surplus})` : ""}
                </td>
              </tr>
            );
          })}
          {ladder.next && (
            <tr className="gath-next">
              <td className="gath-hits">{ladder.next.hits}</td>
              <td className="gath-needs">{ladder.next.needsIp ?? "—"}</td>
              <td className="gath-combo" colSpan={2}>
                {ladder.next.needsIp === null ? `beyond IP ${ipCap}` : "out of reach with your gear"}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </>
  );
}

export function GatheringView({ data }: { data: GatheringData }) {
  const version = registry.find((t) => t.id === "gathering")?.version;
  const [prefs, setPrefs] = useState<GatheringPrefs>(() => readPrefs(data));
  useEffect(() => writePrefs(prefs), [prefs]); // GATH-13

  const profession = prefs.profession;
  const mine = prefs[profession];
  const nodes = nodesFor(data, profession);
  const node = nodes.find((n) => n.id === mine.nodeId) ?? nodes[0];
  const slots = buffSlotsFor(data, profession);
  const selected = slots
    .map(({ slot, buffs }) => buffs.find((b) => b.id === mine.buffs[slot]))
    .filter((b): b is Buff => b !== undefined);
  const effects = buffEffects(data, profession, mine.skill, selected, mine.custom);

  const setMine = (patch: Partial<ProfessionPrefs>) =>
    setPrefs((p) => ({ ...p, [p.profession]: { ...p[p.profession], ...patch } }));
  const toggleOwned = (key: "ownedTools" | "ownedOils", id: string) =>
    setPrefs((p) => ({
      ...p,
      [key]: p[key].includes(id) ? p[key].filter((x) => x !== id) : [...p[key], id],
    }));

  const ladder = useMemo<Ladder | null>(
    () =>
      node
        ? buildLadder({
            data,
            node,
            baseSkill: mine.skill,
            effectiveSkill: effects.effectiveSkill,
            multiplierPct: effects.multiplierPct,
            owned: prefs.ownedOnly
              ? { tools: new Set(prefs.ownedTools), oils: new Set(prefs.ownedOils) }
              : null,
          })
        : null,
    [data, node, mine.skill, effects.effectiveSkill, effects.multiplierPct, prefs.ownedOnly, prefs.ownedTools, prefs.ownedOils],
  );

  // GATH-11: the banner is for placeholders only; community values just get a marker.
  const showBanner = data.formula.source === "placeholder" || node?.source === "placeholder";

  return (
    <div className="gathering">
      <div className="tool-header">
        <h1 className="tool-title">
          Gathering Optimizer {version && <span className="tool-version">v{version}</span>}
        </h1>
      </div>

      {showBanner && <div className="warning">Some values are placeholders. Hit counts may differ in game.</div>}

      <section className="panel gath-inputs">
        <div className="seg" role="group" aria-label="Profession">
          {(["mining", "woodcutting"] as const).map((p) => (
            <button
              key={p}
              type="button"
              className="seg-btn"
              aria-pressed={p === profession}
              onClick={() => setPrefs((prev) => ({ ...prev, profession: p }))}
            >
              {PROFESSION_LABEL[p]}
            </button>
          ))}
        </div>

        <div className="gath-field-row">
          <label className="gath-field">
            Node
            <select aria-label="Node" value={node?.id ?? ""} onChange={(e) => setMine({ nodeId: e.target.value })}>
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
          </label>
          {node && (
            <div className="gath-node">
              <strong>{node.name}</strong> · HP {node.hp} <Marker of={node} /> · Hardness {node.hardness}{" "}
              <Marker of={node} />
            </div>
          )}
        </div>

        <div className="gath-field-row">
          <label className="gath-field">
            Skill
            <input
              type="number"
              aria-label="Skill"
              min={0}
              max={data.meta.maxSkill}
              value={mine.skill}
              onChange={(e) => setMine({ skill: clampInt(e.target.value, data.meta.maxSkill) })}
            />
          </label>
          {slots.map(({ slot, buffs }) => {
            const chosen = buffs.find((b) => b.id === mine.buffs[slot]);
            return (
              <label key={slot} className="gath-field">
                {capitalize(slot)}
                <select
                  aria-label={`${capitalize(slot)} buff`}
                  value={chosen?.id ?? ""}
                  onChange={(e) => {
                    const { [slot]: _dropped, ...rest } = mine.buffs;
                    setMine({ buffs: e.target.value ? { ...rest, [slot]: e.target.value } : rest });
                  }}
                >
                  <option value="">none</option>
                  {buffs.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({buffEffect(b)})
                    </option>
                  ))}
                </select>
                {chosen && <Marker of={chosen} />}
              </label>
            );
          })}
          <label className="gath-field">
            Custom
            <input
              type="number"
              aria-label="Custom skill bonus"
              min={0}
              max={MAX_CUSTOM_BONUS}
              value={mine.custom}
              onChange={(e) => setMine({ custom: clampInt(e.target.value, MAX_CUSTOM_BONUS) })}
            />
          </label>
          <span className="gath-effective">→ effective skill {effects.effectiveSkill}</span>
        </div>

        <label className="toolbar-check">
          <input
            type="checkbox"
            checked={prefs.ownedOnly}
            onChange={(e) => setPrefs((p) => ({ ...p, ownedOnly: e.target.checked }))}
          />
          Only what I own
        </label>
        {prefs.ownedOnly && (
          <fieldset className="gath-owned">
            <legend>What I own</legend>
            <div className="gath-owned-list">
              {data.tools
                .filter((t) => t.profession === profession)
                .map((t) => (
                  <label key={t.id} className="toolbar-check">
                    <input
                      type="checkbox"
                      checked={prefs.ownedTools.includes(t.id)}
                      onChange={() => toggleOwned("ownedTools", t.id)}
                    />
                    {t.name}
                  </label>
                ))}
            </div>
            <div className="gath-owned-list">
              {data.oils.map((o) => (
                <label key={o.id} className="toolbar-check">
                  <input
                    type="checkbox"
                    checked={prefs.ownedOils.includes(o.id)}
                    onChange={() => toggleOwned("ownedOils", o.id)}
                  />
                  {o.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </section>

      <section className="panel gath-results">
        {ladder ? (
          <LadderView ladder={ladder} profession={profession} ipCap={data.meta.ipCap} />
        ) : (
          <p className="gath-none">No nodes for this profession yet.</p>
        )}
      </section>

      <p className="hint">
        Game data: {data.meta.gameVersion} · updated {data.meta.updated}
      </p>
    </div>
  );
}

/** The shipped data file, validated once when the page's chunk loads. */
const loaded = (() => {
  try {
    return { data: validateGatheringData(raw) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
})();

export default function Gathering() {
  if ("error" in loaded) {
    return <div className="warning">The gathering data file is invalid: {loaded.error}</div>;
  }
  return <GatheringView data={loaded.data} />;
}
