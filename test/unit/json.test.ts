import { describe, it, expect } from 'vitest';
import { safeParse, safeStringify, stableStringify, serialize, deserialize, checksumJson } from '../../src/util/json';

describe('safeParse', () => {
  it('should parse valid JSON', () => {
    expect(safeParse('{"a":1}')).toEqual({ a: 1 });
  });

  it('should return undefined for invalid JSON', () => {
    expect(safeParse('not json')).toBeUndefined();
  });

  it('should return undefined for arrays', () => {
    expect(safeParse('[1,2,3]')).toBeUndefined();
  });

  it('should return undefined for primitives', () => {
    expect(safeParse('"hello"')).toBeUndefined();
    expect(safeParse('42')).toBeUndefined();
  });
});

describe('safeStringify', () => {
  it('should stringify objects', () => {
    expect(safeStringify({ a: 1 })).toBe('{"a":1}');
  });

  it('should pretty print', () => {
    const result = safeStringify({ a: 1 }, true);
    expect(result).toContain('\n');
  });
});

describe('stableStringify', () => {
  it('should sort keys', () => {
    const a = stableStringify({ b: 2, a: 1 });
    const b = stableStringify({ a: 1, b: 2 });
    expect(a).toBe(b);
  });
});

describe('serialize / deserialize', () => {
  it('should round-trip simple objects', () => {
    const obj = { name: 'test', count: 42, active: true };
    const serialized = serialize(obj);
    const deserialized = deserialize(serialized);
    expect(deserialized).toEqual(obj);
  });

  it('should handle BigInt', () => {
    const obj = { big: BigInt(123) };
    const serialized = serialize(obj);
    const deserialized = deserialize(serialized);
    expect(deserialized).toEqual(obj);
  });

  it('should handle Date', () => {
    const obj = { date: new Date('2024-01-01') };
    const serialized = serialize(obj);
    const deserialized = deserialize(serialized);
    expect((deserialized as { date: Date }).date).toBeInstanceOf(Date);
  });

  it('should return undefined for invalid JSON', () => {
    expect(deserialize('invalid')).toBeUndefined();
  });
});

describe('checksumJson', () => {
  it('should return same checksum for same data', () => {
    expect(checksumJson({ a: 1 })).toBe(checksumJson({ a: 1 }));
  });

  it('should return different checksums for different data', () => {
    expect(checksumJson({ a: 1 })).not.toBe(checksumJson({ a: 2 }));
  });

  it('should be order-independent', () => {
    expect(checksumJson({ b: 2, a: 1 })).toBe(checksumJson({ a: 1, b: 2 }));
  });
});
