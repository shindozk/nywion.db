import type { JsonObject } from '../core/types';

export function safeParse(json: string): JsonObject | undefined {
  try {
    const parsed = JSON.parse(json);
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as JsonObject;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function safeStringify(obj: unknown, pretty = false): string {
  return JSON.stringify(obj, null, pretty ? 2 : undefined);
}

export function stableStringify(obj: unknown): string {
  return JSON.stringify(obj, Object.keys(obj as Record<string, unknown>).sort());
}

export function checksumJson(obj: unknown): number {
  const str = stableStringify(obj);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash + char) | 0;
  }
  return hash >>> 0;
}

export function replacer(_key: string, value: unknown): unknown {
  if (typeof value === 'bigint') return { __bigint: value.toString() };
  if (value instanceof Date) return { __date: value.toISOString() };
  if (value instanceof RegExp) return { __regexp: { source: value.source, flags: value.flags } };
  return value;
}

function wrapSpecialTypes(obj: unknown): unknown {
  if (typeof obj === 'bigint') return { __bigint: obj.toString() };
  if (obj instanceof Date) return { __date: obj.toISOString() };
  if (obj instanceof RegExp) return { __regexp: { source: obj.source, flags: obj.flags } };
  if (Array.isArray(obj)) return obj.map(wrapSpecialTypes);
  if (obj !== null && typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      result[k] = wrapSpecialTypes(v);
    }
    return result;
  }
  return obj;
}

export function reviver(_key: string, value: unknown): unknown {
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (obj.__bigint !== undefined) return BigInt(obj.__bigint as string);
    if (obj.__date !== undefined) return new Date(obj.__date as string);
    if (obj.__regexp !== undefined) {
      const r = obj.__regexp as { source: string; flags: string };
      return new RegExp(r.source, r.flags);
    }
  }
  return value;
}

export function serialize(obj: unknown, pretty = false): string {
  const wrapped = wrapSpecialTypes(obj);
  return JSON.stringify(wrapped, null, pretty ? 2 : undefined);
}

export function deserialize<T = unknown>(json: string): T | undefined {
  try {
    return JSON.parse(json, reviver) as T;
  } catch {
    return undefined;
  }
}
