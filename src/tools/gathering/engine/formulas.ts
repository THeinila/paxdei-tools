/** The damage-formula registry (ADR 0017, GDAT-4). `data/gathering.json` picks a
 * formula by id and supplies its params. Everything else in the optimizer only
 * calls these two functions, so a newly supplied formula is one entry here. */

export type Params = Record<string, number>;

export interface Formula {
  /** Params the data file must supply. */
  params: readonly string[];
  /** Item Power added by effective skill. Must not decrease as skill rises (GDAT-5). */
  skillItemPower(effectiveSkill: number, p: Params): number;
  /** Damage per hit at a total Item Power. Must not decrease as IP rises (GDAT-5). */
  damage(totalItemPower: number, p: Params): number;
}

const num = (p: Params, k: string): number => p[k] ?? 0;

export const formulas: Record<string, Formula> = {
  /** GDAT-7/GDAT-8: a stand-in until the real formula is known. */
  "placeholder-linear": {
    params: ["ipPerSkill", "baseDamage", "damagePerIp", "maxDamage"],
    skillItemPower: (s, p) => Math.floor(num(p, "ipPerSkill") * s),
    damage: (ip, p) => Math.min(num(p, "maxDamage"), num(p, "baseDamage") + num(p, "damagePerIp") * ip),
  },
};

/** Fitted to in-game observations (2026-12-02): damage = ⌊baseDamage + IP / ipPerDamage⌋,
 * about one damage per 30 IP, the same for mining and woodcutting. Hardness plays no
 * part. Skill IP is still the placeholder rate. */
formulas["linear-floor"] = {
  params: ["baseDamage", "ipPerDamage", "ipPerSkill"],
  skillItemPower: (s, p) => Math.floor(num(p, "ipPerSkill") * s),
  // The small slack keeps an exact quotient from landing a hair under a whole number.
  damage: (ip, p) => {
    const per = num(p, "ipPerDamage");
    return per > 0 ? Math.floor(num(p, "baseDamage") + ip / per + 1e-9) : 0;
  },
};

export function getFormula(id: string): Formula | undefined {
  return Object.hasOwn(formulas, id) ? formulas[id] : undefined;
}
