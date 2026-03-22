'use strict';

const fs = require('fs');
const path = require('path');

const ENV_FILES = [
  '.env',
  '.env.local',
  '.env.development',
  '.env.production',
  '.env.staging',
  '.env.test',
  '.env.example',
  '.env.sample',
  '.env.template',
];

function parseEnvFile(filePath) {
  const vars = new Map();
  if (!fs.existsSync(filePath)) return vars;

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    // Remove surrounding quotes
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    if (/^[A-Z_][A-Z0-9_]*$/i.test(key)) {
      vars.set(key, value);
    }
  }

  return vars;
}

function findEnvFiles(dir) {
  const found = [];
  for (const name of ENV_FILES) {
    const fp = path.join(dir, name);
    if (fs.existsSync(fp)) {
      found.push({ name, path: fp, vars: parseEnvFile(fp) });
    }
  }
  return found;
}

module.exports = { parseEnvFile, findEnvFiles, ENV_FILES };
