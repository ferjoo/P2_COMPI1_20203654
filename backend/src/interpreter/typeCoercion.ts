import type { GoType } from '../ast/nodes';

type CoercionResult = { value: unknown; dataType: GoType } | null;

/** Apply the GoScript type coercion rules for binary + */
export function applyAdd(
  lv: unknown, lt: GoType,
  rv: unknown, rt: GoType
): CoercionResult {
  const l = lv as number | string | boolean;
  const r = rv as number | string | boolean;

  if (lt === 'string' || rt === 'string') {
    return { value: String(l) + String(r), dataType: 'string' };
  }
  if (lt === 'float64' || rt === 'float64') {
    return { value: Number(l) + Number(r), dataType: 'float64' };
  }
  if (lt === 'int' && rt === 'int')   return { value: (l as number) + (r as number), dataType: 'int' };
  if (lt === 'int' && rt === 'bool')  return { value: (l as number) + (r as boolean ? 1 : 0), dataType: 'int' };
  if (lt === 'int' && rt === 'rune')  return { value: (l as number) + (r as number), dataType: 'int' };
  if (lt === 'bool' && rt === 'int')  return { value: ((l as boolean) ? 1 : 0) + (r as number), dataType: 'int' };
  if (lt === 'bool' && rt === 'bool') return { value: (l as boolean) || (r as boolean), dataType: 'bool' };
  if (lt === 'bool' && rt === 'rune') return { value: ((l as boolean) ? 1 : 0) + (r as number), dataType: 'int' };
  if (lt === 'rune' && rt === 'int')  return { value: (l as number) + (r as number), dataType: 'int' };
  if (lt === 'rune' && rt === 'bool') return { value: (l as number) + ((r as boolean) ? 1 : 0), dataType: 'int' };
  if (lt === 'rune' && rt === 'rune') return { value: (l as number) + (r as number), dataType: 'int' };
  return null;
}

/** Apply the GoScript type coercion rules for binary - */
export function applySub(
  lv: unknown, lt: GoType,
  rv: unknown, rt: GoType
): CoercionResult {
  const l = lv as number | boolean;
  const r = rv as number | boolean;
  const toNum = (v: unknown, t: GoType) =>
    t === 'bool' ? (v ? 1 : 0) : Number(v);

  if (lt === 'float64' || rt === 'float64') {
    return { value: toNum(l, lt) - toNum(r, rt), dataType: 'float64' };
  }
  if (lt === 'bool' && rt === 'bool') return { value: (l as boolean) && !(r as boolean), dataType: 'bool' };
  if (['int','bool','rune'].includes(lt) && ['int','bool','rune'].includes(rt)) {
    return { value: toNum(l, lt) - toNum(r, rt), dataType: 'int' };
  }
  return null;
}

/** Apply the GoScript type coercion rules for binary * */
export function applyMul(
  lv: unknown, lt: GoType,
  rv: unknown, rt: GoType
): CoercionResult {
  const l = lv as number | string | boolean;
  const r = rv as number | string | boolean;
  const toNum = (v: unknown, t: GoType) =>
    t === 'bool' ? (v ? 1 : 0) : Number(v);

  if (lt === 'int' && rt === 'string')
    return { value: (r as string).repeat(l as number), dataType: 'string' };
  if (lt === 'string' && rt === 'int')
    return { value: (l as string).repeat(r as number), dataType: 'string' };
  if (lt === 'float64' || rt === 'float64')
    return { value: toNum(l, lt) * toNum(r, rt), dataType: 'float64' };
  if (lt === 'bool' && rt === 'bool') return { value: (l as boolean) && (r as boolean), dataType: 'bool' };
  if (['int','bool','rune'].includes(lt) && ['int','bool','rune'].includes(rt))
    return { value: toNum(l, lt) * toNum(r, rt), dataType: 'int' };
  return null;
}

/** Apply the GoScript type coercion rules for binary / */
export function applyDiv(
  lv: unknown, lt: GoType,
  rv: unknown, rt: GoType
): CoercionResult {
  const l = Number(lv);
  const r = Number(rv);

  if (lt === 'float64' || rt === 'float64') {
    return { value: l / r, dataType: 'float64' };
  }
  if (lt === 'int' && rt === 'int') {
    return { value: Math.trunc(l / r), dataType: 'int' };
  }
  return null;
}

/** Apply GoScript % — only int % int */
export function applyMod(
  lv: unknown, lt: GoType,
  rv: unknown, rt: GoType
): CoercionResult {
  if (lt === 'int' && rt === 'int') {
    return { value: (lv as number) % (rv as number), dataType: 'int' };
  }
  return null;
}

/** Returns the numeric value of a rune/bool/int/float for comparison */
export function toNumeric(v: unknown, t: GoType): number {
  if (t === 'bool') return (v as boolean) ? 1 : 0;
  return Number(v);
}

/** Check if two types are comparable with == != */
export function areEqualityCompatible(lt: GoType, rt: GoType): boolean {
  if (lt === rt) return true;
  if ((lt === 'int' || lt === 'float64') && (rt === 'int' || rt === 'float64')) return true;
  return false;
}

/** Check if two types are comparable with < > <= >= */
export function areRelationalCompatible(lt: GoType, rt: GoType): boolean {
  const numeric = ['int', 'float64', 'rune'];
  return (numeric.includes(lt) && numeric.includes(rt)) || (lt === rt);
}
