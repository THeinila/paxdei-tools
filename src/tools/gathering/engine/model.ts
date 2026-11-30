/** The game model, with no UI: total IP, damage, hits and buff effects. */
import { getFormula, type Formula } from "./formulas.ts";
import type { Buff, GatheringData, Oil, Profession, Tool } from "./types.ts";

/** The data file's formula. Validation (GDAT-4) guarantees it exists. */
function formulaOf(data: GatheringData): Formula {
  const f = getFormula(data.formula.id);
  if (!f) throw new Error(`unknown formula ${data.formula.id}`);
  return f;
}

export function skillItemPower(data: GatheringData, effectiveSkill: number): number {
  return formulaOf(data).skillItemPower(effectiveSkill, data.formula.params);
}

/** GDAT-6: tool + oil + skill IP. */
export function totalItemPower(data: GatheringData, tool: Tool, oil: Oil | undefined, effectiveSkill: number): number {
  return tool.itemPower + (oil?.itemPower ?? 0) + skillItemPower(data, effectiveSkill);
}

/** GDAT-7: damage per hit, with the multiplier applied after the formula. */
export function damagePerHit(data: GatheringData, totalIp: number, multiplierPct: number): number {
  // (100 + m) / 100 rather than 1 + m / 100: 20 × 1.13 is 22.599999999999998, but
  // 20 × 113 / 100 is exactly 22.6.
  return (formulaOf(data).damage(totalIp, data.formula.params) * (100 + multiplierPct)) / 100;
}

/** How far past a whole number a quotient may land through floating-point error and
 * still count as that number. Real hit counts are far below 10⁶, so a true
 * fraction is never this close to an integer. */
const ROUNDING_SLACK = 1e-9;

/** GDAT-7: ⌈HP / damage⌉, or null when the damage can't break the node. */
export function hitsToBreak(hp: number, damage: number): number | null {
  if (!(damage > 0)) return null;
  return Math.max(1, Math.ceil(hp / damage - ROUNDING_SLACK));
}

export interface BuffEffects {
  effectiveSkill: number;
  multiplierPct: number;
}

/** GDAT-9: the selected buffs (at most one per slot) plus the custom bonus. Buffs for
 * other professions add nothing. Effective skill isn't capped at `maxSkill`. */
export function buffEffects(
  data: GatheringData,
  profession: Profession,
  baseSkill: number,
  selected: readonly Buff[],
  customBonus: number,
): BuffEffects {
  const slots = new Set<string>();
  let effectiveSkill = baseSkill + customBonus;
  let multiplierPct = 0;
  for (const b of selected) {
    if (slots.has(b.slot)) throw new Error(`two buffs selected in slot ${b.slot}`);
    slots.add(b.slot);
    if (!b.professions.includes(profession)) continue;
    effectiveSkill += b.skillBonus;
    multiplierPct += b.damageMultiplierPct ?? 0;
  }
  return { effectiveSkill, multiplierPct: data.meta.features.damageMultiplier ? multiplierPct : 0 };
}
