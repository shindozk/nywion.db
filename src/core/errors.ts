export class DatabaseError extends Error {
  constructor(public code: string, message: string, public details?: unknown) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class NotFoundError extends DatabaseError {
  constructor(resource: string) {
    super('NOT_FOUND', `${resource} not found`);
  }
}

export class ValidationError extends DatabaseError {
  constructor(errors: Array<{ field: string; message: string }>) {
    super('VALIDATION_FAILED', `Validation failed: ${errors.map((e) => `${e.field}: ${e.message}`).join('; ')}`, { errors });
  }
}

export class TransactionError extends DatabaseError {
  constructor(action: string, details?: unknown) {
    super('TRANSACTION_FAILED', `Transaction ${action} failed`, details);
  }
}

export class SchemaError extends DatabaseError {
  constructor(problem: string) {
    super('SCHEMA_ERROR', problem);
  }
}

export class QueryError extends DatabaseError {
  constructor(problem: string) {
    super('QUERY_ERROR', problem);
  }
}

export class StorageError extends DatabaseError {
  constructor(action: string, details?: unknown) {
    super('STORAGE_ERROR', `Storage operation "${action}" failed`, details);
  }
}

export class EncryptionError extends DatabaseError {
  constructor(action: string, details?: unknown) {
    super('ENCRYPTION_ERROR', `Encryption ${action} failed`, details);
  }
}

export class MigrationError extends DatabaseError {
  constructor(version: number, details?: unknown) {
    super('MIGRATION_FAILED', `Migration to v${version} failed`, details);
  }
}

export class ConflictError extends DatabaseError {
  constructor(message: string, details?: unknown) {
    super('CONFLICT', message, details);
  }
}
