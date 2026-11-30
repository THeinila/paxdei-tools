/** Validating `data/gathering.json` (GDAT-1..4). The file is hand-edited
 * (ADR 0016), so every mistake should name the entry and field it's in. */
import { getFormula } from "./formulas.ts";
import { PROFESSIONS, QUALITIES, SOURCES, type GatheringData } from "./types.ts";

export class GatheringDataError extends Error {}

type Obj = Record<string, unknown>;

function fail(path: string, expected: string): never {
  throw new GatheringDataError(`${path}: expected ${expected}`);
}

function obj(v: unknown, path: string): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(path, "an object");
  return v as Obj;
}

function arr(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) fail(path, "an array");
  return v;
}

function str(o: Obj, k: string, path: string): void {
  if (typeof o[k] !== "string" || o[k] === "") fail(`${path}.${k}`, "a non-empty string");
}

function bool(o: Obj, k: string, path: string): void {
  if (typeof o[k] !== "boolean") fail(`${path}.${k}`, "true or false");
}

/** A finite number ≥ 0 (or > 0 with `positive`), whole with `int`. */
function num(o: Obj, k: string, path: string, opts: { int?: boolean; positive?: boolean } = {}): void {
  const v = o[k];
  const ok =
    typeof v === "number" &&
    Number.isFinite(v) &&
    (opts.positive ? v > 0 : v >= 0) &&
    (!opts.int || Number.isInteger(v));
  if (!ok) fail(`${path}.${k}`, `${opts.int ? "a whole number" : "a number"} ${opts.positive ? "> 0" : "≥ 0"}`);
}

function oneOf(o: Obj, k: string, path: string, allowed: readonly string[]): void {
  if (!allowed.includes(o[k] as string)) fail(`${path}.${k}`, `one of ${allowed.join(", ")}`);
}

/** GDAT-3: `source` is required, `note` optional. */
function provenance(o: Obj, path: string): void {
  oneOf(o, "source", path, SOURCES);
  if (o.note !== undefined && typeof o.note !== "string") fail(`${path}.note`, "a string");
}

/** Check each entry of a list, then that ids are unique (GDAT-2). */
function list(raw: Obj, key: string, check: (o: Obj, path: string) => void): void {
  const seen = new Set<string>();
  arr(raw[key], key).forEach((v, i) => {
    const e = obj(v, `${key}[${i}]`);
    const path = typeof e.id === "string" ? `${key}[${i}] (${e.id})` : `${key}[${i}]`;
    str(e, "id", path);
    check(e, path);
    provenance(e, path);
    if (seen.has(e.id as string)) throw new GatheringDataError(`${key}: duplicate id ${e.id as string}`);
    seen.add(e.id as string);
  });
}

export function validateGatheringData(input: unknown): GatheringData {
  const raw = obj(input, "file");

  const meta = obj(raw.meta, "meta");
  str(meta, "updated", "meta");
  str(meta, "gameVersion", "meta");
  num(meta, "maxSkill", "meta", { int: true, positive: true });
  num(meta, "ipCap", "meta", { int: true, positive: true });
  bool(obj(meta.features, "meta.features"), "damageMultiplier", "meta.features");

  const formula = obj(raw.formula, "formula");
  str(formula, "id", "formula");
  const params = obj(formula.params, "formula.params");
  for (const k of Object.keys(params)) {
    if (typeof params[k] !== "number" || !Number.isFinite(params[k])) fail(`formula.params.${k}`, "a number");
  }
  provenance(formula, "formula");
  const f = getFormula(formula.id as string);
  if (!f) throw new GatheringDataError(`formula.id: unknown formula ${formula.id as string}`);
  for (const k of f.params) {
    if (typeof params[k] !== "number" || !Number.isFinite(params[k])) fail(`formula.params.${k}`, "a number");
  }

  list(raw, "tools", (t, path) => {
    str(t, "name", path);
    str(t, "iconPath", path);
    oneOf(t, "profession", path, PROFESSIONS);
    num(t, "tier", path, { int: true });
    oneOf(t, "quality", path, QUALITIES);
    num(t, "itemPower", path, { int: true }); // the ladder searches whole IPs
    num(t, "hardness", path, { int: true });
    num(t, "minSkill", path, { int: true });
  });
  list(raw, "oils", (o, path) => {
    str(o, "name", path);
    str(o, "iconPath", path);
    num(o, "tier", path, { int: true });
    num(o, "itemPower", path, { int: true });
  });
  list(raw, "nodes", (n, path) => {
    str(n, "name", path);
    oneOf(n, "profession", path, PROFESSIONS);
    num(n, "hardness", path, { int: true });
    num(n, "hp", path, { positive: true });
  });
  list(raw, "buffs", (b, path) => {
    str(b, "name", path);
    str(b, "slot", path);
    const profs = b.professions;
    if (!Array.isArray(profs) || profs.length === 0 || !profs.every((p) => PROFESSIONS.includes(p as never))) {
      fail(`${path}.professions`, "a non-empty list of mining and woodcutting");
    }
    num(b, "skillBonus", path, { int: true });
    if (b.damageMultiplierPct !== undefined) num(b, "damageMultiplierPct", path);
  });

  return input as GatheringData;
}
