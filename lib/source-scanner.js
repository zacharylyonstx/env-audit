'use strict';

const fs = require('fs');
const path = require('path');

// Patterns to extract env var usage from source code
const ENV_PATTERNS = [
  // JavaScript/TypeScript: process.env.VAR_NAME or process.env['VAR_NAME'] or process.env["VAR_NAME"]
  { regex: /process\.env\.([A-Z_][A-Z0-9_]*)/g, lang: 'js/ts' },
  { regex: /process\.env\[['"]([A-Z_][A-Z0-9_]*)['"]\]/g, lang: 'js/ts' },
  // Python: os.environ['VAR'], os.environ.get('VAR'), os.getenv('VAR')
  { regex: /os\.environ\[['"]([A-Z_][A-Z0-9_]*)['"]\]/g, lang: 'python' },
  { regex: /os\.environ\.get\(\s*['"]([A-Z_][A-Z0-9_]*)['"]/g, lang: 'python' },
  { regex: /os\.getenv\(\s*['"]([A-Z_][A-Z0-9_]*)['"]/g, lang: 'python' },
  // Go: os.Getenv("VAR")
  { regex: /os\.Getenv\(\s*"([A-Z_][A-Z0-9_]*)"\s*\)/g, lang: 'go' },
  // Ruby: ENV['VAR'] or ENV.fetch('VAR')
  { regex: /ENV\[['"]([A-Z_][A-Z0-9_]*)['"]\]/g, lang: 'ruby' },
  { regex: /ENV\.fetch\(\s*['"]([A-Z_][A-Z0-9_]*)['"]/g, lang: 'ruby' },
  // Rust: env::var("VAR") or std::env::var("VAR")
  { regex: /(?:std::)?env::var\(\s*"([A-Z_][A-Z0-9_]*)"\s*\)/g, lang: 'rust' },
  // PHP: getenv('VAR'), $_ENV['VAR'], $_SERVER['VAR']
  { regex: /getenv\(\s*['"]([A-Z_][A-Z0-9_]*)['"]\s*\)/g, lang: 'php' },
  { regex: /\$_ENV\[['"]([A-Z_][A-Z0-9_]*)['"]\]/g, lang: 'php' },
  // Java: System.getenv("VAR")
  { regex: /System\.getenv\(\s*"([A-Z_][A-Z0-9_]*)"\s*\)/g, lang: 'java' },
  // .NET: Environment.GetEnvironmentVariable("VAR")
  { regex: /Environment\.GetEnvironmentVariable\(\s*"([A-Z_][A-Z0-9_]*)"\s*\)/g, lang: 'dotnet' },
];

const SOURCE_EXTENSIONS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs',
  '.py', '.pyw',
  '.go',
  '.rb',
  '.rs',
  '.php',
  '.java', '.kt', '.scala',
  '.cs', '.fs',
  '.vue', '.svelte',
  '.sh', '.bash', '.zsh',
]);

const IGNORE_DIRS = new Set([
  'node_modules', '.git', '.next', '.nuxt', 'dist', 'build',
  'vendor', '__pycache__', '.venv', 'venv', 'target',
  'coverage', '.cache', '.turbo', '.output', 'out',
  'bin', 'obj', '.idea', '.vscode',
]);

function walkDir(dir, maxDepth = 8, depth = 0) {
  const files = [];
  if (depth > maxDepth) return files;

  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return files;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.env') continue;

    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (!IGNORE_DIRS.has(entry.name)) {
        files.push(...walkDir(fullPath, maxDepth, depth + 1));
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SOURCE_EXTENSIONS.has(ext)) {
        files.push(fullPath);
      }
    }
  }

  return files;
}

function scanSourceForEnvVars(dir) {
  const files = walkDir(dir);
  const usages = new Map(); // varName -> [{ file, line, lang }]

  for (const filePath of files) {
    let content;
    try {
      const stat = fs.statSync(filePath);
      if (stat.size > 1024 * 512) continue; // Skip files > 512KB
      content = fs.readFileSync(filePath, 'utf8');
    } catch {
      continue;
    }

    const lines = content.split('\n');

    for (const pattern of ENV_PATTERNS) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        let match;
        pattern.regex.lastIndex = 0;
        while ((match = pattern.regex.exec(line)) !== null) {
          const varName = match[1];
          if (!usages.has(varName)) {
            usages.set(varName, []);
          }
          usages.get(varName).push({
            file: path.relative(dir, filePath),
            line: i + 1,
            lang: pattern.lang,
          });
        }
      }
    }
  }

  return { usages, fileCount: files.length };
}

module.exports = { scanSourceForEnvVars, walkDir, SOURCE_EXTENSIONS, IGNORE_DIRS };
