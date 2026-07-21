import { describe, it, expect } from 'vitest';
import { deepClone, getPath, setPath, mergeDeep, pick, omit, equals } from '../../src/util/object';

describe('deepClone', () => {
  it('should clone primitives', () => {
    expect(deepClone(42)).toBe(42);
    expect(deepClone('hello')).toBe('hello');
    expect(deepClone(null)).toBe(null);
    expect(deepClone(true)).toBe(true);
  });

  it('should clone objects deeply', () => {
    const obj = { a: { b: { c: 1 } }, d: [1, 2, 3] };
    const cloned = deepClone(obj);
    expect(cloned).toEqual(obj);
    expect(cloned).not.toBe(obj);
    expect(cloned.a).not.toBe(obj.a);
    expect(cloned.d).not.toBe(obj.d);
  });

  it('should clone dates', () => {
    const d = new Date('2024-01-01');
    const cloned = deepClone(d);
    expect(cloned).toBeInstanceOf(Date);
    expect(cloned.getTime()).toBe(d.getTime());
  });

  it('should clone arrays', () => {
    const arr = [1, { a: 2 }, [3, 4]];
    const cloned = deepClone(arr);
    expect(cloned).toEqual(arr);
    expect(cloned).not.toBe(arr);
  });
});

describe('getPath', () => {
  it('should get nested values', () => {
    const obj = { a: { b: { c: 42 } } };
    expect(getPath(obj, 'a.b.c')).toBe(42);
  });

  it('should return undefined for missing paths', () => {
    const obj = { a: { b: 1 } };
    expect(getPath(obj, 'a.x.y')).toBeUndefined();
  });

  it('should handle top-level values', () => {
    const obj = { x: 10 };
    expect(getPath(obj, 'x')).toBe(10);
  });
});

describe('setPath', () => {
  it('should set nested values', () => {
    const obj = { a: { b: 1 } };
    const result = setPath(obj, 'a.b', 2);
    expect(result.a.b).toBe(2);
  });

  it('should create missing paths', () => {
    const obj = {};
    const result = setPath(obj, 'a.b.c', 'hello');
    expect(result.a.b.c).toBe('hello');
  });

  it('should not mutate original', () => {
    const obj = { a: 1 };
    const result = setPath(obj, 'a', 2);
    expect(obj.a).toBe(1);
    expect(result.a).toBe(2);
  });
});

describe('mergeDeep', () => {
  it('should merge objects deeply', () => {
    const a = { x: 1, y: { z: 2 } };
    const b = { y: { w: 3 }, v: 4 };
    const result = mergeDeep(a, b);
    expect(result).toEqual({ x: 1, y: { z: 2, w: 3 }, v: 4 });
  });

  it('source overrides target', () => {
    const result = mergeDeep({ a: 1 }, { a: 2 });
    expect(result.a).toBe(2);
  });
});

describe('pick', () => {
  it('should pick specified keys', () => {
    const obj = { a: 1, b: 2, c: 3 };
    expect(pick(obj, ['a', 'c'])).toEqual({ a: 1, c: 3 });
  });

  it('should ignore missing keys', () => {
    expect(pick({ a: 1 }, ['a', 'x'])).toEqual({ a: 1 });
  });
});

describe('omit', () => {
  it('should omit specified keys', () => {
    const obj = { a: 1, b: 2, c: 3 };
    expect(omit(obj, ['b'])).toEqual({ a: 1, c: 3 });
  });
});

describe('equals', () => {
  it('should compare primitives', () => {
    expect(equals(1, 1)).toBe(true);
    expect(equals(1, 2)).toBe(false);
    expect(equals('a', 'a')).toBe(true);
    expect(equals(null, null)).toBe(true);
    expect(equals(null, undefined)).toBe(false);
  });

  it('should compare objects', () => {
    expect(equals({ a: 1, b: { c: 2 } }, { a: 1, b: { c: 2 } })).toBe(true);
    expect(equals({ a: 1 }, { a: 2 })).toBe(false);
  });

  it('should compare arrays', () => {
    expect(equals([1, 2, 3], [1, 2, 3])).toBe(true);
    expect(equals([1, 2], [1, 2, 3])).toBe(false);
  });
});
