'use strict';

const { parseEnvFile } = require('./lib/env-parser');
const { parseArgs } = require('./lib/args');
const { createColors } = require('./lib/colors');
const fs = require('fs');
const path = require('path');
const os = require('os');

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) {
    passed++;
    console.log(`  ✔ ${msg}`);
  } else {
    failed++;
    console.log(`  ✖ ${msg}`);
  }
}

// Test arg parsing
console.log('\n--- Args ---');
const a1 = parseArgs(['--sync', '--check', '--dir', '/tmp']);
assert(a1.sync === true, '--sync');
assert(a1.check === true, '--check');
assert(a1.dir === '/tmp', '--dir /tmp');

const a2 = parseArgs(['--secrets', '--no-color']);
assert(a2.secrets === true, '--secrets');
assert(a2.color === false, '--no-color');

const a3 = parseArgs(['-h']);
assert(a3.help === true, '-h');

// Test env parsing
console.log('\n--- Env Parser ---');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'env-audit-test-'));
const envFile = path.join(tmpDir, '.env');
fs.writeFileSync(envFile, `
# Comment
DATABASE_URL="postgres://localhost/mydb"
API_KEY=sk_test_12345
EMPTY_VAR=
QUOTED='single quoted'
NODE_ENV=production
`);

const vars = parseEnvFile(envFile);
assert(vars.get('DATABASE_URL') === 'postgres://localhost/mydb', 'Parses quoted values');
assert(vars.get('API_KEY') === 'sk_test_12345', 'Parses unquoted values');
assert(vars.get('EMPTY_VAR') === '', 'Parses empty values');
assert(vars.get('QUOTED') === 'single quoted', 'Parses single-quoted values');
assert(vars.size === 5, `Found 5 variables (got ${vars.size})`);

// Test colors
console.log('\n--- Colors ---');
const cEnabled = createColors(true);
const cDisabled = createColors(false);
assert(cEnabled.red('x').includes('\x1b['), 'Colors enabled includes ANSI');
assert(!cDisabled.red('x').includes('\x1b['), 'Colors disabled strips ANSI');

// Test sync
console.log('\n--- Sync ---');
const { syncEnvExample } = require('./lib/sync');
const result = syncEnvExample(tmpDir);
assert(result.success === true, 'Sync succeeds');
assert(result.keyCount === 5, `Sync has 5 keys (got ${result.keyCount})`);
const exampleContent = fs.readFileSync(path.join(tmpDir, '.env.example'), 'utf8');
assert(exampleContent.includes('DATABASE_URL='), 'Example has key');
assert(!exampleContent.includes('postgres://'), 'Example strips value');

// Cleanup
fs.rmSync(tmpDir, { recursive: true });

console.log(`\n--- Results: ${passed} passed, ${failed} failed ---\n`);
process.exit(failed > 0 ? 1 : 0);
