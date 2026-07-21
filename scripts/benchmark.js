#!/usr/bin/env node

/**
 * nywion.db - Benchmark script
 * Measures performance of key operations.
 */

const { Database } = require('../dist');

async function benchmark() {
  console.log('nywion.db Benchmark');
  console.log('==================\n');

  const db = new Database({
    storage: { adapter: 'memory' },
    cache: { maxSize: 10000, strategy: 'lru' },
  });

  await db.init();
  await db.createTable('bench');

  const iterations = 10000;

  // Benchmark: Set
  console.log(`Set ${iterations} records...`);
  const setStart = Date.now();
  for (let i = 0; i < iterations; i++) {
    await db.set(`key${i}`, { id: i, name: `User ${i}`, value: Math.random() }, 'bench');
  }
  const setTime = Date.now() - setStart;
  console.log(`  ${setTime}ms (${Math.round(iterations / setTime * 1000)} ops/sec)\n`);

  // Benchmark: Get
  console.log(`Get ${iterations} records...`);
  const getStart = Date.now();
  for (let i = 0; i < iterations; i++) {
    await db.get(`key${i}`, 'bench');
  }
  const getTime = Date.now() - getStart;
  console.log(`  ${getTime}ms (${Math.round(iterations / getTime * 1000)} ops/sec)\n`);

  // Benchmark: Query
  console.log(`Query all records...`);
  const queryStart = Date.now();
  for (let i = 0; i < 100; i++) {
    await db.query('bench', { field: 'id', op: 'gte', value: 0 });
  }
  const queryTime = Date.now() - queryStart;
  console.log(`  ${queryTime}ms (${Math.round(100 / queryTime * 1000)} queries/sec)\n`);

  // Benchmark: Delete
  console.log(`Delete ${iterations} records...`);
  const delStart = Date.now();
  for (let i = 0; i < iterations; i++) {
    await db.delete(`key${i}`, 'bench');
  }
  const delTime = Date.now() - delStart;
  console.log(`  ${delTime}ms (${Math.round(iterations / delTime * 1000)} ops/sec)\n`);

  // Stats
  console.log('Final Stats:');
  console.log(JSON.stringify(db.getStats(), null, 2));

  await db.close();
}

benchmark().catch(console.error);
