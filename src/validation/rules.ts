import type { JsonObject } from '../core/types';

export type ValidationRule = {
  required?: boolean;
  type?: string;
  default?: unknown | ((ctx: { record: JsonObject; field: string }) => unknown);
  validate?: (value: unknown, ctx: { record: JsonObject; field: string }) => boolean | string;
  min?: number;
  max?: number;
  pattern?: string;
  enum?: unknown[];
  description?: string;
};

export const rules = {
  required(type?: string): ValidationRule {
    return { required: true, type };
  },

  optional(type?: string): ValidationRule {
    return { required: false, type };
  },

  string(): ValidationRule {
    return { type: 'string' };
  },

  number(): ValidationRule {
    return { type: 'number' };
  },

  boolean(): ValidationRule {
    return { type: 'boolean' };
  },

  object(): ValidationRule {
    return { type: 'object' };
  },

  array(): ValidationRule {
    return { type: 'array' };
  },

  min(n: number): ValidationRule {
    return { min: n };
  },

  max(n: number): ValidationRule {
    return { max: n };
  },

  pattern(p: string): ValidationRule {
    return { pattern: p };
  },

  oneOf(values: unknown[]): ValidationRule {
    return { enum: values };
  },

  custom(fn: (value: unknown, ctx: { record: JsonObject; field: string }) => boolean | string): ValidationRule {
    return { validate: fn };
  },

  default(value: unknown | ((ctx: { record: JsonObject; field: string }) => unknown)): ValidationRule {
    return { default: value };
  },

  email(): ValidationRule {
    return {
      type: 'string',
      pattern: '^[^@]+@[^@]+\\.[^@]+$',
    };
  },

  uuid(): ValidationRule {
    return {
      type: 'string',
      pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
    };
  },
};
