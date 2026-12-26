'use strict';

const assert = require('node:assert/strict');
const { scanAndRepair } = require('../scripts/repair-utf8-mojibake.cjs');

const findings = scanAndRepair(false);
const invalid = findings.filter(item => item.error);
const mojibake = findings.filter(item => item.replacements);
assert.deepEqual(invalid.map(item => item.file), [], 'project source files must be valid UTF-8');
assert.deepEqual(mojibake.map(item => item.file), [], 'project source files must not contain reversible UTF-8 mojibake');
for (const file of ['public/world-generator.worker.js', 'src/index.js', 'tests/world-engine-worker.test.cjs']) {
  const source = require('node:fs').readFileSync(file, 'utf8');
  assert.doesNotMatch(source, /Pa\?s|Regi\?o natural/, `${file} must not contain damaged Portuguese labels`);
}
console.log('UTF-8 integrity: scanned source, SQL, configuration, and documentation; no invalid bytes or reversible mojibake found.');
