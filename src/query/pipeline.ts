import type { Key, JsonValue, JsonObject, Filter, SortSpec, ProjectionSpec, QueryResult } from '../core/types';
import { matchFilter } from './builder';

export type TransformStep = {
  name: string;
  fn: (records: JsonObject[]) => JsonObject[];
};

export type AggregateStep = {
  name: string;
  fn: (records: JsonObject[]) => JsonObject[];
};

export class QueryPipeline {
  private steps: TransformStep[] = [];
  private aggs: AggregateStep[] = [];

  pipe(step: TransformStep): this {
    this.steps.push(step);
    return this;
  }

  aggregate(step: AggregateStep): this {
    this.aggs.push(step);
    return this;
  }

  execute(data: Map<Key, JsonValue>): QueryResult<JsonObject> {
    let records: JsonObject[] = [];
    for (const [, v] of data) {
      if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
        records.push(v as JsonObject);
      }
    }

    for (const step of this.steps) {
      records = step.fn(records);
    }
    for (const agg of this.aggs) {
      records = agg.fn(records);
    }

    return {
      data: records,
      count: records.length,
      total: records.length,
      limit: null,
      offset: 0,
    };
  }

  static filterStep(filter: Filter): TransformStep {
    return {
      name: 'filter',
      fn: (records) => records.filter((r) => matchFilter(r, filter)),
    };
  }

  static sortStep(field: string, direction: 'asc' | 'desc' = 'asc'): TransformStep {
    return {
      name: 'sort',
      fn: (records) =>
        [...records].sort((a, b) => {
          const aVal = (a as Record<string, unknown>)[field] as string | number;
          const bVal = (b as Record<string, unknown>)[field] as string | number;
          if (aVal === bVal) return 0;
          return (aVal < bVal ? -1 : 1) * (direction === 'desc' ? -1 : 1);
        }),
    };
  }

  static limitStep(n: number): TransformStep {
    return { name: 'limit', fn: (records) => records.slice(0, n) };
  }

  static skipStep(n: number): TransformStep {
    return { name: 'skip', fn: (records) => records.slice(n) };
  }

  static groupByStep(field: string): AggregateStep {
    return {
      name: 'groupBy',
      fn: (records) => {
        const groups = new Map<string, JsonObject[]>();
        for (const r of records) {
          const key = String((r as Record<string, unknown>)[field] ?? 'null');
          const arr = groups.get(key) ?? [];
          arr.push(r);
          groups.set(key, arr);
        }
        return [...groups.entries()].map(([k, v]) => ({ [field]: k, count: v.length, items: v } as unknown as JsonObject));
      },
    };
  }
}
