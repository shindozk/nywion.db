import { describe, it, expect } from 'vitest';
import { Schema } from '../../src/validation/schema';
import { rules } from '../../src/validation/rules';
import { Validator } from '../../src/validation/validator';

describe('Schema', () => {
  const userSchema = new Schema('user', {
    name: { ...rules.required('string'), ...rules.min(2) },
    age: { ...rules.required('number') },
    email: { ...rules.required('string'), ...rules.pattern('^[^@]+@[^@]+$') },
  }, { strict: true });

  it('should validate valid record', () => {
    const result = userSchema.validate({ name: 'Alice', age: 30, email: 'a@b.com' });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('should reject missing required fields', () => {
    const result = userSchema.validate({ age: 30 });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes('required'))).toBe(true);
  });

  it('should reject unknown fields in strict mode', () => {
    const result = userSchema.validate({ name: 'Alice', age: 30, email: 'a@b.com', extra: true });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes('Unknown field'))).toBe(true);
  });

  it('should reject invalid pattern', () => {
    const result = userSchema.validate({ name: 'Alice', age: 30, email: 'not-an-email' });
    expect(result.valid).toBe(false);
  });

  it('should apply defaults', () => {
    const schema = new Schema('test', {
      name: { type: 'string', default: 'unnamed' },
    });
    const result = schema.validate({});
    expect(result.valid).toBe(true);
  });

  it('should validate custom function', () => {
    const schema = new Schema('test', {
      value: {
        type: 'number',
        validate: (v) => (v as number) > 0 || 'Must be positive',
      },
    });
    expect(schema.validate({ value: 5 }).valid).toBe(true);
    expect(schema.validate({ value: -1 }).valid).toBe(false);
  });

  it('should validate min for numbers', () => {
    const schema = new Schema('test', {
      age: { type: 'number', min: 18 },
    });
    expect(schema.validate({ age: 20 }).valid).toBe(true);
    expect(schema.validate({ age: 15 }).valid).toBe(false);
  });

  it('should validate max for numbers', () => {
    const schema = new Schema('test', {
      score: { type: 'number', max: 100 },
    });
    expect(schema.validate({ score: 50 }).valid).toBe(true);
    expect(schema.validate({ score: 150 }).valid).toBe(false);
  });

  it('should validate min for string length', () => {
    const schema = new Schema('test', {
      name: { type: 'string', min: 3 },
    });
    expect(schema.validate({ name: 'Alice' }).valid).toBe(true);
    expect(schema.validate({ name: 'Al' }).valid).toBe(false);
  });

  it('should validate max for string length', () => {
    const schema = new Schema('test', {
      name: { type: 'string', max: 5 },
    });
    expect(schema.validate({ name: 'Alice' }).valid).toBe(true);
    expect(schema.validate({ name: 'Alexander' }).valid).toBe(false);
  });

  it('should validate min for array length', () => {
    const schema = new Schema('test', {
      tags: { type: 'array', min: 1 },
    });
    expect(schema.validate({ tags: ['a'] }).valid).toBe(true);
    expect(schema.validate({ tags: [] }).valid).toBe(false);
  });

  it('should validate max for array length', () => {
    const schema = new Schema('test', {
      tags: { type: 'array', max: 3 },
    });
    expect(schema.validate({ tags: ['a', 'b'] }).valid).toBe(true);
    expect(schema.validate({ tags: ['a', 'b', 'c', 'd'] }).valid).toBe(false);
  });

  it('should validate enum', () => {
    const schema = new Schema('test', {
      role: { type: 'string', enum: ['admin', 'user', 'guest'] },
    });
    expect(schema.validate({ role: 'admin' }).valid).toBe(true);
    expect(schema.validate({ role: 'superuser' }).valid).toBe(false);
  });

  it('should validate multiple rules combined', () => {
    const schema = new Schema('test', {
      age: { type: 'number', required: true, min: 0, max: 150 },
    });
    expect(schema.validate({ age: 25 }).valid).toBe(true);
    expect(schema.validate({}).valid).toBe(false);
    expect(schema.validate({ age: -5 }).valid).toBe(false);
    expect(schema.validate({ age: 200 }).valid).toBe(false);
  });
});

describe('Validator', () => {
  const validator = new Validator();

  validator.register('user', {
    name: { type: 'string', required: true },
    age: { type: 'number', required: true },
  });

  it('should validate with registered schema', () => {
    const result = validator.validate('user', { name: 'Alice', age: 30 });
    expect(result.valid).toBe(true);
  });

  it('should throw on invalid schema name', () => {
    expect(() => validator.validate('unknown', {})).toThrow('not found');
  });

  it('should validateOrThrow', () => {
    expect(() => validator.validateOrThrow('user', { name: 'Alice', age: 30 })).not.toThrow();
    expect(() => validator.validateOrThrow('user', {})).toThrow();
  });

  it('should list schemas', () => {
    expect(validator.list()).toContain('user');
  });

  it('should check has', () => {
    expect(validator.has('user')).toBe(true);
    expect(validator.has('unknown')).toBe(false);
  });
});

describe('rules', () => {
  it('should create required rule', () => {
    const rule = rules.required('string');
    expect(rule.required).toBe(true);
    expect(rule.type).toBe('string');
  });

  it('should create optional rule', () => {
    const rule = rules.optional();
    expect(rule.required).toBe(false);
  });

  it('should create email rule', () => {
    const rule = rules.email();
    expect(rule.type).toBe('string');
    expect(rule.pattern).toBeTruthy();
  });

  it('should create uuid rule', () => {
    const rule = rules.uuid();
    expect(rule.type).toBe('string');
  });

  it('should create custom rule', () => {
    const rule = rules.custom((v) => (v as number) > 0 || 'Must be positive');
    expect(rule.validate).toBeDefined();
  });

  it('should create oneOf rule', () => {
    const rule = rules.oneOf(['a', 'b', 'c']);
    expect(rule.enum).toEqual(['a', 'b', 'c']);
  });
});
