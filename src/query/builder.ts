import type { Filter, FilterCondition, FilterOperator, JsonObject, Path, SortSpec, SortDirection, ProjectionSpec } from '../core/types';

export class QueryBuilder {
  private filters: FilterCondition[] = [];
  private fnFilters: Array<(r: JsonObject) => boolean> = [];
  private sorts: SortSpec[] = [];
  private _limit: number | null = null;
  private _offset = 0;
  private projection: ProjectionSpec | null = null;

  where(field: Path, op: FilterOperator, value: unknown): this;
  where(filter: Filter): this;
  where(fieldOrFilter: Path | Filter, op?: FilterOperator, value?: unknown): this {
    if (typeof fieldOrFilter === 'function') {
      this.fnFilters.push(fieldOrFilter);
    } else if (typeof fieldOrFilter === 'object' && fieldOrFilter !== null) {
      if ('$and' in fieldOrFilter || '$or' in fieldOrFilter || '$not' in fieldOrFilter) {
        const logical = fieldOrFilter as { $and?: Filter[]; $or?: Filter[]; $not?: Filter };
        if (logical.$and) {
          for (const f of logical.$and) this.where(f);
        }
        if (logical.$or) {
          this.fnFilters.push((r) => logical.$or!.some((f) => matchFilter(r, f)));
        }
        if (logical.$not) {
          this.fnFilters.push((r) => !matchFilter(r, logical.$not!));
        }
      } else {
        this.filters.push(fieldOrFilter as FilterCondition);
      }
    } else {
      this.filters.push({ field: fieldOrFilter as Path, op: op!, value });
    }
    return this;
  }

  sort(field: Path, direction: SortDirection = 'asc'): this {
    this.sorts.push({ field, direction });
    return this;
  }

  limit(n: number): this {
    this._limit = n;
    return this;
  }

  offset(n: number): this {
    this._offset = n;
    return this;
  }

  project(spec: ProjectionSpec): this {
    this.projection = spec;
    return this;
  }

  select(...fields: Path[]): this {
    this.projection = { include: fields };
    return this;
  }

  exclude(...fields: Path[]): this {
    this.projection = { exclude: fields };
    return this;
  }

  build(): {
    filters: FilterCondition[];
    fnFilters: Array<(r: JsonObject) => boolean>;
    sorts: SortSpec[];
    limit: number | null;
    offset: number;
    projection: ProjectionSpec | null;
  } {
    return {
      filters: this.filters,
      fnFilters: this.fnFilters,
      sorts: this.sorts,
      limit: this._limit,
      offset: this._offset,
      projection: this.projection,
    };
  }

  reset(): void {
    this.filters = [];
    this.fnFilters = [];
    this.sorts = [];
    this._limit = null;
    this._offset = 0;
    this.projection = null;
  }
}

export function matchFilter(record: JsonObject, filter: Filter): boolean {
  if (typeof filter === 'function') return filter(record);
  if ('$and' in filter && filter.$and) return filter.$and.every((f) => matchFilter(record, f));
  if ('$or' in filter && filter.$or) return filter.$or.some((f) => matchFilter(record, f));
  if ('$not' in filter && filter.$not) return !matchFilter(record, filter.$not);

  const cond = filter as FilterCondition;
  const fieldValue = getNestedValue(record, cond.field);
  return matchCondition(fieldValue, cond.op, cond.value);
}

function matchCondition(fieldValue: unknown, op: FilterOperator, value: unknown): boolean {
  switch (op) {
    case 'eq': return fieldValue === value;
    case 'neq': return fieldValue !== value;
    case 'gt': return (fieldValue as number) > (value as number);
    case 'gte': return (fieldValue as number) >= (value as number);
    case 'lt': return (fieldValue as number) < (value as number);
    case 'lte': return (fieldValue as number) <= (value as number);
    case 'in': return Array.isArray(value) && value.includes(fieldValue);
    case 'nin': return Array.isArray(value) && !value.includes(fieldValue);
    case 'contains': return typeof fieldValue === 'string' && fieldValue.includes(value as string);
    case 'regex': return typeof fieldValue === 'string' && new RegExp(value as string).test(fieldValue);
    case 'exists': return value ? fieldValue !== undefined : fieldValue === undefined;
    case 'type': return typeof fieldValue === value;
    case 'all': return Array.isArray(fieldValue) && Array.isArray(value) && value.every((v) => fieldValue.includes(v));
    case 'size': return Array.isArray(fieldValue) && fieldValue.length === value;
    default: return false;
  }
}

function getNestedValue(obj: JsonObject, path: Path): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}
