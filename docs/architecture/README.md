# Architecture

## Overview

nywion.db is organized into modular layers:

```
┌─────────────────────────────────────────┐
│              Database (core)             │
├─────────┬─────────┬─────────┬───────────┤
│ Storage │  Query  │ Session │ Validation│
├─────────┴─────────┴─────────┴───────────┤
│         Security / Observability        │
├─────────────────────────────────────────┤
│      Cache / Index / Migration          │
├─────────────────────────────────────────┤
│            Utilities                    │
└─────────────────────────────────────────┘
```

## Modules

### Core (`src/core/`)
- `database.ts` - Main Database class, orchestrates all modules
- `types.ts` - TypeScript type definitions
- `errors.ts` - Custom error classes
- `config.ts` - Default configuration and merge logic

### Storage (`src/storage/`)
- `adapters/memory.ts` - In-memory storage
- `adapters/file.ts` - Filesystem-based storage (JSON files)
- `adapters/hybrid.ts` - Memory + filesystem with LRU eviction
- `wal.ts` - Write-Ahead Logging for crash recovery
- `snapshots.ts` - Backup and restore

### Query (`src/query/`)
- `builder.ts` - Fluent QueryBuilder API
- `executor.ts` - Query execution engine
- `pipeline.ts` - Composable query pipeline
- `planner.ts` - Query cost estimation

### Session (`src/session/`)
- `manager.ts` - Session and ReadOnlyView
- `transaction.ts` - ACID transactions with Mutex
- `identity-map.ts` - Track dirty/changed records

### Validation (`src/validation/`)
- `schema.ts` - Schema definition and validation
- `rules.ts` - Pre-built validation rules
- `validator.ts` - Schema registry and validation

### Security (`src/security/`)
- `encryption.ts` - AES-256-GCM encryption
- `compression.ts` - gzip/brotli/deflate compression
- `access.ts` - Role-based access control

### Observability (`src/observability/`)
- `logger.ts` - Structured logging
- `metrics.ts` - Counters, gauges, histograms
- `tracer.ts` - Distributed tracing spans

### Cache (`src/cache/`)
- `lru.ts` - Least Recently Used eviction
- `lfu.ts` - Least Frequently Used eviction

### Index (`src/index/`)
- `btree.ts` - B-Tree index for range queries
- `hash.ts` - Hash index for exact matches
- `unique.ts` - Unique constraint index

### Migration (`src/migration/`)
- `runner.ts` - Versioned migration runner
- `versions.ts` - Migration utilities

### Server (`src/server/`)
- `http.ts` - REST API server
- `ws.ts` - WebSocket server
- `protocol.ts` - JSON-RPC protocol

## Data Flow

1. **Write**: Database.set() → Validation → Compression → Encryption → Storage + Cache + WAL + Indexes
2. **Read**: Database.get() → Cache hit? → Storage fallback → Decompression → Decryption
3. **Query**: Database.query() → Executor → Filter → Sort → Project → Paginate
4. **Transaction**: Mutex acquire → Execute ops → Commit all → Release mutex
