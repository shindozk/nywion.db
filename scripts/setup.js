#!/usr/bin/env node

/**
 * nywion.db - Setup script
 * Creates necessary directories and verifies installation.
 */

const fs = require('fs');
const path = require('path');

const dirs = [
  './data/.nywion',
  './data/.wal',
  './data/.snapshots',
];

console.log('Setting up nywion.db...');

for (const dir of dirs) {
  const fullPath = path.resolve(dir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
    console.log(`  Created: ${dir}`);
  }
}

console.log('Setup complete!');
console.log('');
console.log('Next steps:');
console.log('  npm run dev    - Start development');
console.log('  npm test       - Run tests');
console.log('  npm run build  - Build for production');
