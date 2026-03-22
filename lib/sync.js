'use strict';

const fs = require('fs');
const path = require('path');

function syncEnvExample(dir) {
  const envPath = path.join(dir, '.env');
  const examplePath = path.join(dir, '.env.example');

  if (!fs.existsSync(envPath)) {
    return { success: false, error: 'No .env file found in current directory' };
  }

  const content = fs.readFileSync(envPath, 'utf8');
  const lines = content.split('\n');
  const outputLines = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // Preserve empty lines and comments
    if (!trimmed || trimmed.startsWith('#')) {
      outputLines.push(line);
      continue;
    }

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) {
      outputLines.push(line);
      continue;
    }

    const key = trimmed.slice(0, eqIndex).trim();
    outputLines.push(`${key}=`);
  }

  const output = outputLines.join('\n');

  // Check if .env.example already exists
  const existed = fs.existsSync(examplePath);
  fs.writeFileSync(examplePath, output, 'utf8');

  const keyCount = outputLines.filter(l => {
    const t = l.trim();
    return t && !t.startsWith('#') && t.includes('=');
  }).length;

  return {
    success: true,
    existed,
    path: examplePath,
    keyCount,
  };
}

module.exports = { syncEnvExample };
