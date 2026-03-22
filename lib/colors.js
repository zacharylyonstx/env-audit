'use strict';

const codes = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',
  bgRed: '\x1b[41m',
  bgYellow: '\x1b[43m',
  bgGreen: '\x1b[42m',
};

function createColors(enabled) {
  const c = {};
  for (const [name, code] of Object.entries(codes)) {
    if (name === 'reset') continue;
    c[name] = enabled ? (s) => `${code}${s}${codes.reset}` : (s) => s;
  }
  return c;
}

const SEVERITY = {
  CRITICAL: 'critical',
  WARNING: 'warning',
  INFO: 'info',
};

function severityIcon(severity, c) {
  switch (severity) {
    case SEVERITY.CRITICAL:
      return c.red('✖ CRITICAL');
    case SEVERITY.WARNING:
      return c.yellow('⚠ WARNING');
    case SEVERITY.INFO:
      return c.blue('ℹ INFO');
    default:
      return severity;
  }
}

module.exports = { createColors, SEVERITY, severityIcon };
