/** The game model, with no UI: total IP, damage and hits. */
import { getFormula, type Formula } from "./formulas.ts";
import type { GatheringData, Oil, Tool } from "./types.ts";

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

/** GDAT-7: damage per hit, from the formula alone. */
export function damagePerHit(data: GatheringData, totalIp: number): number {
  return formulaOf(data).damage(totalIp, data.formula.params);
}

/** How far past a whole number a quotient may land through floating-point error and
 * still count as that number. Real hit counts are far below 10⁶, so a true
 * fraction is never this close to an integer. */
const ROUNDING_SLACK = 1e-9;

/** GDAT-7: the first hit does damage × multiplier (the buff has a cooldown), every later
 * hit plain damage. Null when the damage can't break the node. */
export function hitsToBreak(hp: number, damage: number, multiplier = 1): number | null {
  if (!(damage > 0)) return null;
  // In hundredths: 20 × 1.13 is 22.599999999999998, but 20 × 113 / 100 is exactly 22.6.
  const first = (damage * Math.round(multiplier * 100)) / 100;
  if (first >= hp) return 1;
  return 1 + Math.max(1, Math.ceil((hp - first) / damage - ROUNDING_SLACK));
}
