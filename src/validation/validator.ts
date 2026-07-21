import type { JsonObject } from '../core/types';
import { Schema, type SchemaDefinition, type ValidationResult, type ValidationError } from './schema';
import { ValidationError as ValidationErrorClass } from '../core/errors';

export class Validator {
  private schemas = new Map<string, Schema>();

  register(name: string, definition: SchemaDefinition, opts?: { strict?: boolean }): void {
    this.schemas.set(name, new Schema(name, definition, opts));
  }

  validate(schemaName: string, record: JsonObject): ValidationResult {
    const schema = this.schemas.get(schemaName);
    if (!schema) {
      throw new ValidationErrorClass([{ field: '_schema', message: `Schema "${schemaName}" not found` }]);
    }
    return schema.validate(record);
  }

  validateOrThrow(schemaName: string, record: JsonObject): void {
    const result = this.validate(schemaName, record);
    if (!result.valid) {
      throw new ValidationErrorClass(result.errors);
    }
  }

  has(schemaName: string): boolean {
    return this.schemas.has(schemaName);
  }

  get(schemaName: string): Schema | undefined {
    return this.schemas.get(schemaName);
  }

  list(): string[] {
    return [...this.schemas.keys()];
  }
}
