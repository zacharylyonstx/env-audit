'use strict';

const { run } = require('./lib/runner');
const { scanSourceForEnvVars } = require('./lib/source-scanner');
const { scanForSecrets } = require('./lib/secret-scanner');
const { findEnvFiles, parseEnvFile } = require('./lib/env-parser');
const { syncEnvExample } = require('./lib/sync');

module.exports = {
  run,
  scanSourceForEnvVars,
  scanForSecrets,
  findEnvFiles,
  parseEnvFile,
  syncEnvExample,
};
