# Quick Start

## Installation

```bash
npm install nywion.db
```

Requires Node.js >= 18.0.0.

## Basic Usage

```typescript
import { Database } from 'nywion.db';

// Create database with memory storage
const db = new Database({
  storage: { adapter: 'memory' },
});

await db.init();

// Create a table
await db.createTable('users');

// Store data
await db.set('user1', { name: 'Alice', age: 30, email: 'alice@example.com' }, 'users');
await db.set('user2', { name: 'Bob', age: 25, email: 'bob@example.com' }, 'users');

// Get data
const user = await db.get('user1', 'users');
console.log(user); // { name: 'Alice', age: 30, email: 'alice@example.com' }

// Query with filters
const result = await db.query('users', { field: 'age', op: 'gte', value: 18 });
console.log(result.data); // [user1, user2]

// Transaction
await db.transaction(async (ctx) => {
  const user = await ctx.get('user1');
  await ctx.set('user1', { ...user, age: 31 });
});

await db.close();
```

## Production Setup

```typescript
import { Database, HttpServer } from 'nywion.db';

const db = new Database({
  storage: {
    adapter: 'hybrid',
    path: './data',
    wal: true,
  },
  cache: {
    maxSize: 10_000,
    strategy: 'lru',
    defaultTtl: 60_000,
  },
  security: {
    encryption: { enabled: true },
    compression: { enabled: true, algorithm: 'gzip' },
  },
  observability: {
    logging: true,
    metrics: true,
  },
});

await db.init();

// Start HTTP server
const http = new HttpServer(db, { port: 3000 });
await http.start();
```

## Schema Validation

```typescript
import { Schema } from 'nywion.db';

const userSchema = new Schema('user', {
  name: { required: true, type: 'string' },
  age: { required: true, type: 'number' },
  email: { type: 'string', pattern: '^[\\w.-]+@[\\w.-]+\\.\\w+$' },
  role: { default: 'user' },
}, { strict: true });

db.setSchema('users', userSchema.definition);

// Now set() validates against the schema
await db.set('user1', { name: 'Alice', age: 30, email: 'alice@example.com' }, 'users');

// Invalid data throws ValidationError
try {
  await db.set('user2', { name: 'Bob' }, 'users');
} catch (err) {
  console.error(err.message); // ValidationError: age is required
}
```

## Indexes

```typescript
// Create indexes
db.createIndex({ name: 'age-idx', field: 'age', type: 'btree' });
db.createIndex({ name: 'email-idx', field: 'email', type: 'hash' });
db.createIndex({ name: 'id-idx', field: 'id', type: 'unique' });

// Indexes are automatically updated on set/delete
```

## Migrations

```typescript
import { createMigration } from 'nywion.db';

const migration1 = createMigration(1, 'add-email-field', async (ctx) => {
  await ctx.addField('users', 'email', '');
});

const migration2 = createMigration(2, 'rename-users-to-members', async (ctx) => {
  await ctx.renameTable('users', 'members');
});

db.getMigrations().register(migration1, migration2);
await db.runMigrations();
```
