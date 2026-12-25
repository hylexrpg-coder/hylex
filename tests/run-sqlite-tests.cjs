'use strict';

const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const tests = [
  'tests/world-exploration-progress.test.py',
  'tests/world-map-delete.test.py',
  'tests/world-special-regions.test.py'
];
const interpreters = process.platform === 'win32'
  ? [{ command: 'py', prefix: ['-3'] }, { command: 'python', prefix: [] }]
  : [{ command: 'python3', prefix: [] }, { command: 'python', prefix: [] }];

for (const test of tests) {
  let executed = false;
  for (const interpreter of interpreters) {
    const result = spawnSync(interpreter.command, [...interpreter.prefix, test], { cwd: root, stdio: 'inherit' });
    if (result.error?.code === 'ENOENT') continue;
    if (result.error) {
      process.stderr.write('Could not start Python for ' + test + ': ' + result.error.message + '\n');
      process.exit(1);
    }
    if (result.status !== 0) process.exit(result.status ?? 1);
    executed = true;
    break;
  }
  if (!executed) {
    process.stderr.write('Python 3 was not found. Install Python 3 to run the SQLite migration tests.\n');
    process.exit(1);
  }
}

process.stdout.write('All SQLite-backed migration tests passed.\n');
