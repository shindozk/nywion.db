import type { Key, JsonValue, JsonObject, Filter, SortSpec, ProjectionSpec, QueryResult, Path } from '../core/types';
import { matchFilter } from './builder';

export interface ExecutionContext {
  data: Map<Key, JsonValue>;
}

export function executeQuery(
  ctx: ExecutionContext,
  opts: {
    filter?: Filter;
    sort?: SortSpec[];
    projection?: ProjectionSpec;
    limit?: number;
    offset?: number;
  },
): QueryResult<JsonObject> {
  let items: JsonObject[] = [];

  for (const [, value] of ctx.data) {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      items.push(value as JsonObject);
    }
  }

  if (opts.filter) {
    items = items.filter((record) => matchFilter(record, opts.filter!));
  }

  const total = items.length;

  if (opts.sort && opts.sort.length > 0) {
    items.sort((a, b) => {
      for (const s of opts.sort!) {
        const aVal = getNested(a, s.field) as string | number | null;
        const bVal = getNested(b, s.field) as string | number | null;
        const dir = s.direction === 'desc' || s.direction === -1 ? -1 : 1;
        if (aVal === bVal) continue;
        if (aVal === undefined || aVal === null) return 1;
        if (bVal === undefined || bVal === null) return -1;
        return (aVal < bVal ? -1 : 1) * dir;
      }
      return 0;
    });
  }

  const offset = opts.offset ?? 0;
  if (offset > 0) items = items.slice(offset);
  if (opts.limit !== null && opts.limit !== undefined) items = items.slice(0, opts.limit);

  if (opts.projection) {
    items = items.map((item) => applyProjection(item, opts.projection!));
  }

  return {
    data: items,
    count: items.length,
    total,
    limit: opts.limit ?? null,
    offset,
  };
}

function getNested(obj: JsonObject, path: Path): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const p of parts) {
    if (current === null || current === undefined) return undefined;
    current = (current as Record<string, unknown>)[p];
  }
  return current;
}

function applyProjection(record: JsonObject, spec: ProjectionSpec): JsonObject {
  if (spec.include) {
    const result: Record<string, unknown> = {};
    for (const field of spec.include) {
      const value = getNested(record, field);
      if (value !== undefined) {
        setNested(result, field, value);
      }
    }
    return result as JsonObject;
  }
  if (spec.exclude) {
    const result = { ...record };
    for (const field of spec.exclude) {
      deleteNested(result, field);
    }
    return result;
  }
  return record;
}

function setNested(obj: Record<string, unknown>, path: Path, value: unknown): void {
  const parts = path.split('.');
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (current[parts[i]!] === undefined || current[parts[i]!] === null) {
      current[parts[i]!] = {};
    }
    current = current[parts[i]!] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]!] = value;
}

function deleteNested(obj: Record<string, unknown>, path: Path): void {
  const parts = path.split('.');
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (current[parts[i]!] === undefined || current[parts[i]!] === null) return;
    current = current[parts[i]!] as Record<string, unknown>;
  }
  delete current[parts[parts.length - 1]!];
}
