#!/usr/bin/env node

'use strict';

const { run } = require('../lib/runner');
const { parseArgs } = require('../lib/args');

const args = parseArgs(process.argv.slice(2));

if (args.help) {
  console.log(`
  env-audit — Audit environment variables for security and consistency

  Usage:
    npx env-audit [options]

  Options:
    --sync         Generate .env.example from .env (strips values)
    --check        CI-friendly mode (exit code 1 if issues found)
    --secrets      Scan source code for hardcoded secrets
    --dir <path>   Target directory (default: cwd)
    --no-color     Disable colored output
    --help         Show this help message
    --version      Show version

  Examples:
    npx env-audit              Full audit of env vars in current project
    npx env-audit --sync       Generate .env.example from .env
    npx env-audit --check      CI check (fails on issues)
    npx env-audit --secrets    Find hardcoded secrets in source code
`);
  process.exit(0);
}

if (args.version) {
  const pkg = require('../package.json');
  console.log(pkg.version);
  process.exit(0);
}

run(args).then(exitCode => {
  process.exit(exitCode);
}).catch(err => {
  console.error(err.message);
  process.exit(1);
});
