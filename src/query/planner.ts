import type { Filter, FilterCondition, SortSpec, ProjectionSpec, JsonObject } from '../core/types';
import { matchFilter } from '../query/builder';

export interface QueryPlan {
  table: string;
  filters: FilterCondition[];
  fnFilters: Array<(r: Record<string, unknown>) => boolean>;
  sorts: SortSpec[];
  projection: ProjectionSpec | null;
  limit: number | null;
  offset: number;
  estimatedCost: number;
}

export function planQuery(
  table: string,
  filter?: Filter,
  sort?: SortSpec[],
  projection?: ProjectionSpec,
  limit?: number,
  offset?: number,
): QueryPlan {
  const filters: FilterCondition[] = [];
  const fnFilters: Array<(r: Record<string, unknown>) => boolean> = [];

  if (filter) {
    if (typeof filter === 'function') {
      fnFilters.push(filter as (r: Record<string, unknown>) => boolean);
    } else if ('field' in filter && 'op' in filter) {
      filters.push(filter as FilterCondition);
    } else if ('$and' in filter || '$or' in filter || '$not' in filter) {
      const logical = filter as { $and?: Filter[]; $or?: Filter[]; $not?: Filter };
      if (logical.$and) {
        for (const f of logical.$and) {
          if (typeof f === 'function') fnFilters.push(f as (r: Record<string, unknown>) => boolean);
          else if ('field' in f && 'op' in f) filters.push(f);
        }
      }
      if (logical.$or) {
        fnFilters.push((r) => logical.$or!.some((f) => matchFilter(r as unknown as JsonObject, f)));
      }
    }
  }

  const estimatedCost = filters.length === 0 ? 100 : 10 + filters.length * 5;

  return {
    table,
    filters,
    fnFilters,
    sorts: sort ?? [],
    projection: projection ?? null,
    limit: limit ?? null,
    offset: offset ?? 0,
    estimatedCost,
  };
}
