import { describe, it, expect } from 'vitest';
import { QueryBuilder, matchFilter } from '../../src/query/builder';

describe('QueryBuilder', () => {
  it('should build with where', () => {
    const qb = new QueryBuilder();
    const plan = qb.where('age', 'gt', 18).build();
    expect(plan.filters).toHaveLength(1);
    expect(plan.filters[0]).toEqual({ field: 'age', op: 'gt', value: 18 });
  });

  it('should chain multiple where', () => {
    const plan = new QueryBuilder()
      .where('age', 'gt', 18)
      .where('name', 'eq', 'Alice')
      .build();
    expect(plan.filters).toHaveLength(2);
  });

  it('should support sort', () => {
    const plan = new QueryBuilder().sort('name', 'desc').build();
    expect(plan.sorts).toEqual([{ field: 'name', direction: 'desc' }]);
  });

  it('should support limit and offset', () => {
    const plan = new QueryBuilder().limit(10).offset(5).build();
    expect(plan.limit).toBe(10);
    expect(plan.offset).toBe(5);
  });

  it('should support projection', () => {
    const plan = new QueryBuilder().select('name', 'age').build();
    expect(plan.projection).toEqual({ include: ['name', 'age'] });
  });

  it('should support exclude', () => {
    const plan = new QueryBuilder().exclude('password').build();
    expect(plan.projection).toEqual({ exclude: ['password'] });
  });

  it('should support function filters', () => {
    const plan = new QueryBuilder().where((r) => (r as Record<string, unknown>).age > 18).build();
    expect(plan.fnFilters).toHaveLength(1);
    expect(plan.filters).toHaveLength(0);
  });

  it('should support $or filter', () => {
    const plan = new QueryBuilder().where({
      $or: [{ field: 'age', op: 'gt' as const, value: 18 }, { field: 'role', op: 'eq' as const, value: 'admin' }],
    }).build();
    expect(plan.fnFilters.length + plan.filters.length).toBeGreaterThan(0);
  });

  it('should support $and filter', () => {
    const plan = new QueryBuilder().where({
      $and: [{ field: 'age', op: 'gt' as const, value: 18 }, { field: 'active', op: 'eq' as const, value: true }],
    }).build();
    expect(plan.filters).toHaveLength(2);
  });

  it('should support $not filter', () => {
    const plan = new QueryBuilder().where({
      $not: { field: 'deleted', op: 'eq' as const, value: true },
    }).build();
    expect(plan.fnFilters).toHaveLength(1);
  });

  it('should reset', () => {
    const qb = new QueryBuilder().where('a', 'eq', 1).sort('a');
    qb.reset();
    const plan = qb.build();
    expect(plan.filters).toHaveLength(0);
    expect(plan.sorts).toHaveLength(0);
  });
});

describe('matchFilter', () => {
  const record = { name: 'Alice', age: 30, active: true, tags: ['admin', 'user'] };

  it('should match eq', () => {
    expect(matchFilter(record, { field: 'name', op: 'eq', value: 'Alice' })).toBe(true);
    expect(matchFilter(record, { field: 'name', op: 'eq', value: 'Bob' })).toBe(false);
  });

  it('should match neq', () => {
    expect(matchFilter(record, { field: 'name', op: 'neq', value: 'Bob' })).toBe(true);
  });

  it('should match gt', () => {
    expect(matchFilter(record, { field: 'age', op: 'gt', value: 25 })).toBe(true);
    expect(matchFilter(record, { field: 'age', op: 'gt', value: 30 })).toBe(false);
  });

  it('should match gte', () => {
    expect(matchFilter(record, { field: 'age', op: 'gte', value: 30 })).toBe(true);
  });

  it('should match lt/lte', () => {
    expect(matchFilter(record, { field: 'age', op: 'lt', value: 35 })).toBe(true);
    expect(matchFilter(record, { field: 'age', op: 'lte', value: 30 })).toBe(true);
  });

  it('should match in', () => {
    expect(matchFilter(record, { field: 'name', op: 'in', value: ['Alice', 'Bob'] })).toBe(true);
    expect(matchFilter(record, { field: 'name', op: 'in', value: ['Bob'] })).toBe(false);
  });

  it('should match nin', () => {
    expect(matchFilter(record, { field: 'name', op: 'nin', value: ['Bob'] })).toBe(true);
  });

  it('should match contains', () => {
    expect(matchFilter(record, { field: 'name', op: 'contains', value: 'lic' })).toBe(true);
  });

  it('should match regex', () => {
    expect(matchFilter(record, { field: 'name', op: 'regex', value: '^Ali' })).toBe(true);
  });

  it('should match exists', () => {
    expect(matchFilter(record, { field: 'name', op: 'exists', value: true })).toBe(true);
    expect(matchFilter(record, { field: 'missing', op: 'exists', value: true })).toBe(false);
  });

  it('should match type', () => {
    expect(matchFilter(record, { field: 'name', op: 'type', value: 'string' })).toBe(true);
  });

  it('should match size', () => {
    expect(matchFilter(record, { field: 'tags', op: 'size', value: 2 })).toBe(true);
  });

  it('should match all', () => {
    expect(matchFilter(record, { field: 'tags', op: 'all', value: ['admin'] })).toBe(true);
  });

  it('should match function filter', () => {
    expect(matchFilter(record, (r) => (r as Record<string, unknown>).age > 25)).toBe(true);
  });

  it('should match $and', () => {
    expect(matchFilter(record, { $and: [
      { field: 'age', op: 'gt', value: 25 },
      { field: 'active', op: 'eq', value: true },
    ] })).toBe(true);
  });

  it('should match $or', () => {
    expect(matchFilter(record, { $or: [
      { field: 'age', op: 'gt', value: 50 },
      { field: 'name', op: 'eq', value: 'Alice' },
    ] })).toBe(true);
  });

  it('should match $not', () => {
    expect(matchFilter(record, { $not: { field: 'name', op: 'eq', value: 'Bob' } })).toBe(true);
  });
});
