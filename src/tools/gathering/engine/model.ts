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

/** GDAT-7: damage per hit, times the damage multiplier (1.00 to 4.00, GATH-15). */
export function damagePerHit(data: GatheringData, totalIp: number, multiplier: number): number {
  // In hundredths: 20 × 1.13 is 22.599999999999998, but 20 × 113 / 100 is exactly 22.6.
  return (formulaOf(data).damage(totalIp, data.formula.params) * Math.round(multiplier * 100)) / 100;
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
