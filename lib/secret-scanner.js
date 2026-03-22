'use strict';

const fs = require('fs');
const path = require('path');
const { walkDir } = require('./source-scanner');

// Secret patterns with descriptions and severity
const SECRET_PATTERNS = [
  // AWS
  { regex: /(?:^|[^a-zA-Z0-9])(AKIA[0-9A-Z]{16})(?:[^a-zA-Z0-9]|$)/g, name: 'AWS Access Key ID', severity: 'critical' },
  { regex: /(?:aws_secret_access_key|aws_secret)\s*[=:]\s*['"]?([A-Za-z0-9/+=]{40})['"]?/gi, name: 'AWS Secret Access Key', severity: 'critical' },

  // Generic API Keys
  { regex: /(?:api[_-]?key|apikey)\s*[=:]\s*['"]([a-zA-Z0-9_\-]{20,})['"]?/gi, name: 'API Key', severity: 'critical' },
  { regex: /(?:api[_-]?secret|apisecret)\s*[=:]\s*['"]([a-zA-Z0-9_\-]{20,})['"]?/gi, name: 'API Secret', severity: 'critical' },

  // Tokens
  { regex: /(?:access[_-]?token|auth[_-]?token|bearer)\s*[=:]\s*['"]([a-zA-Z0-9_\-.]{20,})['"]?/gi, name: 'Access/Auth Token', severity: 'critical' },
  { regex: /(?:refresh[_-]?token)\s*[=:]\s*['"]([a-zA-Z0-9_\-.]{20,})['"]?/gi, name: 'Refresh Token', severity: 'critical' },

  // Private Keys
  { regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g, name: 'Private Key', severity: 'critical' },
  { regex: /-----BEGIN PGP PRIVATE KEY BLOCK-----/g, name: 'PGP Private Key', severity: 'critical' },

  // Passwords
  { regex: /(?:password|passwd|pwd)\s*[=:]\s*['"]([^'"]{8,})['"]?/gi, name: 'Password', severity: 'critical' },
  { regex: /(?:db_password|database_password|db_pass)\s*[=:]\s*['"]([^'"]{4,})['"]?/gi, name: 'Database Password', severity: 'critical' },

  // Connection Strings
  { regex: /(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis|amqp):\/\/[^\s'"]+:[^\s'"]+@[^\s'"]+/gi, name: 'Database Connection String', severity: 'critical' },

  // GitHub
  { regex: /(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{36,}/g, name: 'GitHub Token', severity: 'critical' },

  // Slack
  { regex: /xox[bpors]-[0-9]{10,}-[a-zA-Z0-9-]+/g, name: 'Slack Token', severity: 'critical' },

  // Stripe
  { regex: /(?:sk|pk)_(?:live|test)_[a-zA-Z0-9]{20,}/g, name: 'Stripe Key', severity: 'critical' },

  // SendGrid
  { regex: /SG\.[a-zA-Z0-9_\-]{22}\.[a-zA-Z0-9_\-]{43}/g, name: 'SendGrid API Key', severity: 'critical' },

  // Twilio
  { regex: /SK[a-f0-9]{32}/g, name: 'Twilio API Key', severity: 'warning' },

  // Google
  { regex: /AIza[0-9A-Za-z_\-]{35}/g, name: 'Google API Key', severity: 'critical' },

  // JWT
  { regex: /eyJ[a-zA-Z0-9_\-]+\.eyJ[a-zA-Z0-9_\-]+\.[a-zA-Z0-9_\-]+/g, name: 'JWT Token', severity: 'warning' },

  // Generic secrets
  { regex: /(?:secret|secret_key|client_secret)\s*[=:]\s*['"]([a-zA-Z0-9_\-]{16,})['"]?/gi, name: 'Generic Secret', severity: 'warning' },

  // Webhook URLs
  { regex: /https:\/\/hooks\.slack\.com\/services\/T[a-zA-Z0-9_]+\/B[a-zA-Z0-9_]+\/[a-zA-Z0-9_]+/g, name: 'Slack Webhook URL', severity: 'critical' },
  { regex: /https:\/\/discord(?:app)?\.com\/api\/webhooks\/[0-9]+\/[a-zA-Z0-9_\-]+/g, name: 'Discord Webhook URL', severity: 'critical' },
];

// Files to always skip for secret scanning
const SKIP_FILES = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
  'Gemfile.lock', 'Cargo.lock', 'poetry.lock',
  'composer.lock', 'go.sum',
]);

// Additional extensions to scan beyond source code
const EXTRA_EXTENSIONS = new Set([
  '.json', '.yaml', '.yml', '.toml', '.xml',
  '.conf', '.cfg', '.ini', '.properties',
  '.env', '.md', '.txt', '.html',
]);

function scanForSecrets(dir) {
  const findings = [];
  const files = walkDir(dir);

  // Also check config files
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    entries = [];
  }

  const allFiles = [...files];

  for (const entry of entries) {
    if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (EXTRA_EXTENSIONS.has(ext) && !SKIP_FILES.has(entry.name)) {
        const fp = path.join(dir, entry.name);
        if (!allFiles.includes(fp)) allFiles.push(fp);
      }
    }
  }

  for (const filePath of allFiles) {
    const basename = path.basename(filePath);
    if (SKIP_FILES.has(basename)) continue;
    // Don't scan .env files for secrets (that's where they belong)
    if (basename.startsWith('.env')) continue;

    let content;
    try {
      const stat = fs.statSync(filePath);
      if (stat.size > 1024 * 512) continue;
      content = fs.readFileSync(filePath, 'utf8');
    } catch {
      continue;
    }

    const lines = content.split('\n');

    for (const pattern of SECRET_PATTERNS) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Skip comments
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue;
        // Skip lines that reference env vars (not hardcoded)
        if (/process\.env|os\.environ|os\.Getenv|ENV\[|env::var|System\.getenv/i.test(line)) continue;

        pattern.regex.lastIndex = 0;
        let match;
        while ((match = pattern.regex.exec(line)) !== null) {
          // Skip common false positives
          const matchStr = match[0];
          if (matchStr.includes('example') || matchStr.includes('placeholder') ||
              matchStr.includes('your_') || matchStr.includes('xxx') ||
              matchStr.includes('TODO') || matchStr.includes('CHANGEME') ||
              matchStr === 'password' || matchStr === 'secret') continue;

          findings.push({
            file: path.relative(dir, filePath),
            line: i + 1,
            pattern: pattern.name,
            severity: pattern.severity,
            snippet: line.trim().slice(0, 100) + (line.trim().length > 100 ? '...' : ''),
          });
        }
      }
    }
  }

  return findings;
}

module.exports = { scanForSecrets, SECRET_PATTERNS };
