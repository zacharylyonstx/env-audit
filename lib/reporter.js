'use strict';

const { severityIcon, SEVERITY } = require('./colors');

function printHeader(title, c) {
  console.log();
  console.log(c.bold(c.cyan(`═══ ${title} ═══`)));
  console.log();
}

function printIssue(issue, c) {
  const icon = severityIcon(issue.severity, c);
  const location = issue.file ? c.gray(`${issue.file}${issue.line ? `:${issue.line}` : ''}`) : '';
  console.log(`  ${icon}  ${issue.message}  ${location}`);
  if (issue.detail) {
    console.log(`         ${c.dim(issue.detail)}`);
  }
}

function printSummary(issues, c) {
  const critical = issues.filter(i => i.severity === SEVERITY.CRITICAL).length;
  const warnings = issues.filter(i => i.severity === SEVERITY.WARNING).length;
  const info = issues.filter(i => i.severity === SEVERITY.INFO).length;

  console.log();
  console.log(c.bold('─── Summary ───'));
  console.log();

  if (issues.length === 0) {
    console.log(`  ${c.green('✔')} No issues found. Your environment looks clean!`);
  } else {
    if (critical > 0) console.log(`  ${c.red(`✖ ${critical} critical`)}`);
    if (warnings > 0) console.log(`  ${c.yellow(`⚠ ${warnings} warning${warnings !== 1 ? 's' : ''}`)}`);
    if (info > 0) console.log(`  ${c.blue(`ℹ ${info} info`)}`);
    console.log(`  ${c.dim(`${issues.length} total issue${issues.length !== 1 ? 's' : ''} found`)}`);
  }

  console.log();
}

function printEnvFiles(envFiles, c) {
  if (envFiles.length === 0) {
    console.log(`  ${c.dim('No .env files found')}`);
    return;
  }

  for (const ef of envFiles) {
    const count = ef.vars.size;
    console.log(`  ${c.green('●')} ${c.bold(ef.name)} ${c.dim(`(${count} variable${count !== 1 ? 's' : ''})`)}`);
  }
}

function printUsageStats(usages, fileCount, c) {
  console.log(`  ${c.dim(`Scanned ${fileCount} source files`)}`);
  console.log(`  ${c.dim(`Found ${usages.size} unique env variables referenced in code`)}`);
}

module.exports = { printHeader, printIssue, printSummary, printEnvFiles, printUsageStats };
