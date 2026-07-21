import type { JsonObject } from '../core/types';

export interface SchemaRule {
  required?: boolean;
  type?: string;
  pattern?: string | RegExp;
  min?: number;
  max?: number;
  enum?: unknown[];
  default?: unknown | ((ctx: { record: JsonObject; field: string }) => unknown);
  validate?: (value: unknown, ctx: { record: JsonObject; field: string }) => boolean | string;
}

export interface SchemaDefinition {
  [field: string]: SchemaRule;
}

export interface SchemaOptions {
  strict?: boolean;
}

export class Schema {
  readonly name: string;
  readonly definition: SchemaDefinition;
  readonly strict: boolean;

  constructor(name: string, definition: SchemaDefinition, opts: SchemaOptions = {}) {
    this.name = name;
    this.definition = definition;
    this.strict = opts.strict ?? true;
  }

  validate(record: JsonObject): ValidationResult {
    const errors: ValidationError[] = [];

    for (const [field, rule] of Object.entries(this.definition)) {
      const value = (record as Record<string, unknown>)[field];

      if (rule.required && (value === undefined || value === null)) {
        errors.push({ field, message: `${field} is required` });
        continue;
      }

      if (value === undefined || value === null) continue;

      if ('type' in rule && rule.type) {
        if (!checkType(value, rule.type)) {
          errors.push({ field, message: `${field} must be of type ${rule.type}, got ${typeof value}` });
        }
      }

      if ('validate' in rule && typeof rule.validate === 'function') {
        const result = rule.validate(value, { record, field });
        if (typeof result === 'string') {
          errors.push({ field, message: result });
        } else if (result === false) {
          errors.push({ field, message: `${field} failed custom validation` });
        }
      }

      if ('min' in rule && rule.min !== undefined) {
        if (typeof value === 'number' && value < rule.min) {
          errors.push({ field, message: `${field} must be >= ${rule.min}` });
        } else if (typeof value === 'string' && value.length < rule.min) {
          errors.push({ field, message: `${field} must have length >= ${rule.min}` });
        } else if (Array.isArray(value) && value.length < rule.min) {
          errors.push({ field, message: `${field} must have >= ${rule.min} items` });
        }
      }

      if ('max' in rule && rule.max !== undefined) {
        if (typeof value === 'number' && value > rule.max) {
          errors.push({ field, message: `${field} must be <= ${rule.max}` });
        } else if (typeof value === 'string' && value.length > rule.max) {
          errors.push({ field, message: `${field} must have length <= ${rule.max}` });
        } else if (Array.isArray(value) && value.length > rule.max) {
          errors.push({ field, message: `${field} must have <= ${rule.max} items` });
        }
      }

      if ('enum' in rule && rule.enum !== undefined) {
        if (!rule.enum.includes(value)) {
          errors.push({ field, message: `${field} must be one of: ${rule.enum.join(', ')}` });
        }
      }

      if ('pattern' in rule && rule.pattern && typeof value === 'string') {
        const regex = typeof rule.pattern === 'string' ? new RegExp(rule.pattern) : rule.pattern;
        if (!regex.test(value)) {
          errors.push({ field, message: `${field} must match pattern ${regex.source}` });
        }
      }

      if ('default' in rule && (value === undefined || value === null)) {
        const defaultVal = typeof rule.default === 'function'
          ? (rule.default as (ctx: { record: JsonObject; field: string }) => unknown)({ record, field })
          : rule.default;
        (record as Record<string, unknown>)[field] = defaultVal;
      }
    }

    if (this.strict) {
      const allowed = new Set(Object.keys(this.definition));
      for (const key of Object.keys(record)) {
        if (!allowed.has(key)) {
          errors.push({ field: key, message: `Unknown field "${key}" in strict mode` });
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
}

function checkType(value: unknown, type: string): boolean {
  switch (type) {
    case 'string': return typeof value === 'string';
    case 'number': return typeof value === 'number' && !Number.isNaN(value);
    case 'boolean': return typeof value === 'boolean';
    case 'object': return value !== null && typeof value === 'object' && !Array.isArray(value);
    case 'array': return Array.isArray(value);
    case 'null': return value === null;
    default: return true;
  }
}
