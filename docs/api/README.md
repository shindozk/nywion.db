# API Reference

## Database

```typescript
import { Database } from 'nywion.db';

const db = new Database(config?, events?);
await db.init();
```

### Configuration

```typescript
{
  storage: {
    adapter: 'memory' | 'file' | 'hybrid',
    path?: string,
    pretty?: boolean,
    wal?: boolean,
  },
  cache: {
    maxSize: number,
    defaultTtl?: number,
    strategy: 'lru' | 'lfu',
  },
  security?: {
    encryption?: { enabled: boolean; key?: string },
    compression?: { enabled: boolean; algorithm?: 'gzip' | 'brotli' | 'deflate' },
  },
  transactions?: {
    timeout?: number,
    isolation?: 'snapshot' | 'read-uncommitted' | 'read-committed',
  },
  observability?: {
    logging?: boolean,
    metrics?: boolean,
  },
}
```

### Methods

| Method | Returns | Description |
|--------|---------|-------------|
| `init()` | `Promise<void>` | Initialize database |
| `close()` | `Promise<void>` | Close database |
| `createTable(name)` | `Promise<void>` | Create a table |
| `dropTable(name)` | `Promise<void>` | Drop a table |
| `listTables()` | `Promise<string[]>` | List all tables |
| `get(key, table?)` | `Promise<T>` | Get value by key |
| `set(key, value, table?, ttl?)` | `Promise<void>` | Store value |
| `delete(key, table?)` | `Promise<boolean>` | Delete value |
| `has(key, table?)` | `Promise<boolean>` | Check existence |
| `query(table, filter?, opts?)` | `Promise<QueryResult>` | Query with filters |
| `buildQuery()` | `QueryBuilder` | Create query builder |
| `transaction(fn, opts?)` | `Promise<T>` | Run transaction |
| `createIndex(def)` | `void` | Create index |
| `dropIndex(name)` | `boolean` | Drop index |
| `createSnapshot(name?)` | `Promise<string>` | Create snapshot |
| `restoreSnapshot(name)` | `Promise<void>` | Restore snapshot |
| `runMigrations()` | `Promise<number>` | Run pending migrations |
| `getStats()` | `object` | Get database stats |

## QueryBuilder

```typescript
db.buildQuery()
  .where('age', 'gte', 18)
  .where('status', 'eq', 'active')
  .sort('name', 'asc')
  .select('name', 'email')
  .limit(10)
  .offset(5)
  .build();
```

## Schema

```typescript
import { Schema } from 'nywion.db';

const schema = new Schema('user', {
  name: { required: true, type: 'string' },
  age: { required: true, type: 'number', min: 0 },
  email: { type: 'string', pattern: '^[\\w.-]+@[\\w.-]+\\.\\w+$' },
}, { strict: true });

db.setSchema('users', schema.definition);
```

## Transactions

```typescript
await db.transaction(async (ctx) => {
  const user = await ctx.get('user1');
  await ctx.set('user1', { ...user, age: user.age + 1 });
}, { timeout: 10_000, readOnly: false });
```

## HTTP Server

```typescript
import { HttpServer } from 'nywion.db';

const http = new HttpServer(db, { port: 3000 });
await http.start();

// Endpoints:
// GET  /health
// GET  /tables
// GET  /api/:table/:key
// GET  /api/:table/query?filter=...&sort=...&limit=...&offset=...
// POST /api/:table/:key
// POST /api/:table/query
// DELETE /api/:table/:key
```

## WebSocket Server

```typescript
import { WsServer } from 'nywion.db';

const ws = new WsServer(db);
const client = ws.addClient((msg) => console.log(msg));

// Message types:
// subscribe, unsubscribe, get, set, delete, query
```
