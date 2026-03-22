'use strict';

const { createColors, SEVERITY } = require('./colors');
const { findEnvFiles } = require('./env-parser');
const { scanSourceForEnvVars } = require('./source-scanner');
const { scanForSecrets } = require('./secret-scanner');
const { syncEnvExample } = require('./sync');
const { printHeader, printIssue, printSummary, printEnvFiles, printUsageStats } = require('./reporter');

async function run(args) {
  const c = createColors(args.color);
  const dir = args.dir;

  console.log();
  console.log(c.bold(c.cyan('🔒 env-audit')) + c.dim(' — Environment Variable Security Audit'));

  // --sync mode
  if (args.sync) {
    printHeader('Sync .env → .env.example', c);
    const result = syncEnvExample(dir);
    if (!result.success) {
      console.log(`  ${c.red('✖')} ${result.error}`);
      return 1;
    }
    console.log(`  ${c.green('✔')} ${result.existed ? 'Updated' : 'Created'} .env.example`);
    console.log(`  ${c.dim(`${result.keyCount} variables (values stripped)`)}`);
    console.log();
    return 0;
  }

  // --secrets only mode
  if (args.secrets && !args.check) {
    printHeader('Secret Detection Scan', c);
    const findings = scanForSecrets(dir);
    if (findings.length === 0) {
      console.log(`  ${c.green('✔')} No hardcoded secrets detected`);
      console.log();
      return 0;
    }

    console.log(`  ${c.red(`Found ${findings.length} potential secret${findings.length !== 1 ? 's' : ''} in source code:`)}`);
    console.log();

    for (const f of findings) {
      printIssue({
        severity: f.severity === 'critical' ? SEVERITY.CRITICAL : SEVERITY.WARNING,
        message: `${f.pattern} detected`,
        file: f.file,
        line: f.line,
        detail: f.snippet,
      }, c);
    }

    console.log();
    return findings.some(f => f.severity === 'critical') ? 1 : 0;
  }

  // Full audit
  const issues = [];

  // 1. Find env files
  printHeader('Environment Files', c);
  const envFiles = findEnvFiles(dir);
  printEnvFiles(envFiles, c);

  // 2. Scan source code
  printHeader('Source Code Analysis', c);
  const { usages, fileCount } = scanSourceForEnvVars(dir);
  printUsageStats(usages, fileCount, c);

  // 3. Cross-reference: find primary .env
  const primaryEnv = envFiles.find(e => e.name === '.env');
  const exampleEnv = envFiles.find(e => e.name === '.env.example' || e.name === '.env.sample' || e.name === '.env.template');

  // Collect all defined vars across all env files
  const allDefined = new Map();
  for (const ef of envFiles) {
    for (const [key, value] of ef.vars) {
      if (!allDefined.has(key)) {
        allDefined.set(key, { value, source: ef.name });
      }
    }
  }

  // 4. Analysis
  printHeader('Audit Results', c);

  // Common system vars to ignore
  const systemVars = new Set([
    'NODE_ENV', 'PATH', 'HOME', 'USER', 'SHELL', 'LANG', 'TERM',
    'PWD', 'HOSTNAME', 'PORT', 'HOST', 'CI', 'DEBUG', 'VERBOSE',
    'TZ', 'EDITOR', 'VISUAL', 'PAGER', 'TMPDIR', 'TEMP', 'TMP',
  ]);

  // Used in code but not in any .env file
  if (primaryEnv || envFiles.length > 0) {
    for (const [varName, locations] of usages) {
      if (systemVars.has(varName)) continue;
      if (!allDefined.has(varName)) {
        issues.push({
          severity: SEVERITY.WARNING,
          message: `${c.bold(varName)} used in code but not defined in any .env file`,
          file: locations[0].file,
          line: locations[0].line,
          detail: locations.length > 1 ? `Referenced in ${locations.length} locations` : undefined,
        });
      }
    }
  }

  // Defined in .env but not used in code
  if (primaryEnv && usages.size > 0) {
    for (const [key] of primaryEnv.vars) {
      if (systemVars.has(key)) continue;
      if (!usages.has(key)) {
        issues.push({
          severity: SEVERITY.INFO,
          message: `${c.bold(key)} defined in .env but not referenced in source code`,
          file: '.env',
          detail: 'May be unused or used by a framework/library',
        });
      }
    }
  }

  // .env vs .env.example consistency
  if (primaryEnv && exampleEnv) {
    for (const [key] of primaryEnv.vars) {
      if (!exampleEnv.vars.has(key)) {
        issues.push({
          severity: SEVERITY.WARNING,
          message: `${c.bold(key)} in .env but missing from ${exampleEnv.name}`,
          file: exampleEnv.name,
          detail: 'Run env-audit --sync to update',
        });
      }
    }

    for (const [key] of exampleEnv.vars) {
      if (!primaryEnv.vars.has(key)) {
        issues.push({
          severity: SEVERITY.INFO,
          message: `${c.bold(key)} in ${exampleEnv.name} but missing from .env`,
          file: '.env',
          detail: 'May need to be configured',
        });
      }
    }
  }

  // Check for .env without .env.example
  if (primaryEnv && !exampleEnv) {
    issues.push({
      severity: SEVERITY.WARNING,
      message: 'No .env.example file found',
      detail: 'Run env-audit --sync to generate one from your .env',
    });
  }

  // Check if .env is in .gitignore
  const fs = require('fs');
  const path = require('path');
  const gitignorePath = path.join(dir, '.gitignore');
  if (primaryEnv && fs.existsSync(gitignorePath)) {
    const gitignore = fs.readFileSync(gitignorePath, 'utf8');
    if (!gitignore.split('\n').some(line => {
      const t = line.trim();
      return t === '.env' || t === '.env*' || t === '.env.*' || t === '*.env';
    })) {
      issues.push({
        severity: SEVERITY.CRITICAL,
        message: '.env file exists but is NOT in .gitignore',
        file: '.gitignore',
        detail: 'Your secrets may be committed to version control!',
      });
    }
  } else if (primaryEnv && !fs.existsSync(gitignorePath)) {
    issues.push({
      severity: SEVERITY.CRITICAL,
      message: '.env file exists but no .gitignore found',
      detail: 'Your secrets may be committed to version control!',
    });
  }

  // Check for empty values in .env
  if (primaryEnv) {
    for (const [key, value] of primaryEnv.vars) {
      if (value === '' || value === '""' || value === "''") {
        issues.push({
          severity: SEVERITY.INFO,
          message: `${c.bold(key)} has an empty value in .env`,
          file: '.env',
        });
      }
    }
  }

  // Scan for hardcoded secrets (always in full audit and check mode)
  const secretFindings = scanForSecrets(dir);
  for (const f of secretFindings) {
    issues.push({
      severity: f.severity === 'critical' ? SEVERITY.CRITICAL : SEVERITY.WARNING,
      message: `Hardcoded ${f.pattern} detected`,
      file: f.file,
      line: f.line,
      detail: f.snippet,
    });
  }

  // Print all issues
  if (issues.length === 0) {
    console.log(`  ${c.green('✔')} No issues found`);
  } else {
    // Sort by severity: critical first, then warning, then info
    const order = { [SEVERITY.CRITICAL]: 0, [SEVERITY.WARNING]: 1, [SEVERITY.INFO]: 2 };
    issues.sort((a, b) => order[a.severity] - order[b.severity]);

    for (const issue of issues) {
      printIssue(issue, c);
    }
  }

  // Summary
  printSummary(issues, c);

  // CI mode: exit 1 if critical or warning issues
  if (args.check) {
    const hasProblems = issues.some(i => i.severity === SEVERITY.CRITICAL || i.severity === SEVERITY.WARNING);
    return hasProblems ? 1 : 0;
  }

  return 0;
}

module.exports = { run };
