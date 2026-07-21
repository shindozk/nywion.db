import type { JsonObject, Path } from '../core/types';

export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') return obj;
  if (obj instanceof Date) return new Date(obj.getTime()) as T;
  if (obj instanceof RegExp) return new RegExp(obj.source, obj.flags) as T;
  if (Array.isArray(obj)) return obj.map((item) => deepClone(item)) as T;
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    result[key] = deepClone(value);
  }
  return result as T;
}

export function getPath(obj: JsonObject, path: Path, separator = '.'): unknown {
  const parts = path.split(separator);
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function setPath(obj: JsonObject, path: Path, value: unknown, separator = '.'): JsonObject {
  const parts = path.split(separator);
  const result = deepClone(obj) as Record<string, unknown>;
  let current = result;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i]!;
    if (current[part] === undefined || current[part] === null) {
      current[part] = {};
    }
    current = current[part] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]!] = value;
  return result as JsonObject;
}

export function mergeDeep(target: JsonObject, source: JsonObject): JsonObject {
  const result = { ...target };
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      (result as Record<string, unknown>)[key] = mergeDeep(
        (result[key] as JsonObject) ?? {},
        value as JsonObject,
      );
    } else {
      (result as Record<string, unknown>)[key] = value;
    }
  }
  return result;
}

export function pick(obj: JsonObject, keys: string[]): JsonObject {
  const result: Record<string, unknown> = {};
  for (const key of keys) {
    if (key in obj) result[key] = obj[key];
  }
  return result as JsonObject;
}

export function omit(obj: JsonObject, keys: string[]): JsonObject {
  const result = { ...obj };
  for (const key of keys) {
    delete (result as Record<string, unknown>)[key];
  }
  return result;
}

export function equals(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a !== typeof b) return false;
  if (typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, i) => equals(item, b[i]));
  }
  const keysA = Object.keys(a as Record<string, unknown>);
  const keysB = Object.keys(b as Record<string, unknown>);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key) => equals((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
}
