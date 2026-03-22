# 🔒 env-audit

**Audit environment variables. Find missing `.env` entries, exposed secrets, and security risks.**

Your `.env` files are a security liability. Hardcoded API keys get committed. `.env.example` drifts out of sync. New developers miss required variables. CI pipelines break silently. `env-audit` catches all of it.

## Install

```bash
# Run directly (no install needed)
npx env-audit

# Or install globally
npm install -g env-audit
```

**Zero dependencies.** Just Node.js.

## Usage

### Full Audit

```bash
npx env-audit
```

Runs a complete environment variable audit:
- Finds all `.env` files (`.env`, `.env.local`, `.env.production`, `.env.development`, etc.)
- Scans source code for env var usage (`process.env`, `os.environ`, `os.Getenv`, and more)
- Cross-references: which vars are used but not defined? Which are defined but unused?
- Checks `.env` vs `.env.example` consistency
- Verifies `.env` is in `.gitignore`
- Scans for hardcoded secrets in source code
- Reports everything with severity levels (critical/warning/info)

### Sync .env.example

```bash
npx env-audit --sync
```

Generates (or updates) `.env.example` from your `.env` file, stripping all values. Keep your example file in sync automatically.

### CI Check Mode

```bash
npx env-audit --check
```

Returns exit code `1` if any critical or warning issues are found. Perfect for CI/CD pipelines:

```yaml
# GitHub Actions
- name: Audit env vars
  run: npx env-audit --check
```

### Secret Detection

```bash
npx env-audit --secrets
```

Dedicated scan for hardcoded secrets in your source code. Detects:

| Pattern | Examples |
|---------|----------|
| AWS Keys | `AKIA...`, `aws_secret_access_key` |
| API Keys & Secrets | `api_key`, `api_secret`, `client_secret` |
| Tokens | `access_token`, `auth_token`, GitHub/Slack/Stripe tokens |
| Private Keys | RSA, EC, DSA, PGP private key blocks |
| Passwords | `password=`, `db_password=` |
| Connection Strings | `postgres://user:pass@host`, `mongodb+srv://...` |
| Webhooks | Slack & Discord webhook URLs |
| JWT | Embedded JWT tokens |
| Platform-specific | Google API keys, SendGrid, Twilio |

## Language Support

`env-audit` finds environment variable usage across multiple languages:

| Language | Pattern |
|----------|---------|
| JavaScript/TypeScript | `process.env.VAR`, `process.env['VAR']` |
| Python | `os.environ['VAR']`, `os.environ.get('VAR')`, `os.getenv('VAR')` |
| Go | `os.Getenv("VAR")` |
| Ruby | `ENV['VAR']`, `ENV.fetch('VAR')` |
| Rust | `env::var("VAR")` |
| PHP | `getenv('VAR')`, `$_ENV['VAR']` |
| Java | `System.getenv("VAR")` |
| .NET | `Environment.GetEnvironmentVariable("VAR")` |

## Options

| Flag | Description |
|------|-------------|
| `--sync` | Generate `.env.example` from `.env` (strips values) |
| `--check` | CI mode — exit code 1 if issues found |
| `--secrets` | Scan source code for hardcoded secrets |
| `--dir <path>` | Target directory (default: current directory) |
| `--no-color` | Disable colored output |
| `--help` | Show help |
| `--version` | Show version |

## What It Catches

### 🔴 Critical
- `.env` not in `.gitignore` (your secrets may be committed!)
- Hardcoded AWS keys, API tokens, passwords in source code
- Private keys embedded in source files
- Database connection strings with credentials

### 🟡 Warning
- Env vars used in code but not defined in `.env`
- Variables in `.env` but missing from `.env.example`
- No `.env.example` file (other devs won't know what's needed)
- Suspicious patterns that could be secrets

### 🔵 Info
- Variables defined in `.env` but not referenced in code
- Variables in `.env.example` but not in `.env`
- Empty values in `.env`

## Programmatic API

```javascript
const { scanForSecrets, scanSourceForEnvVars, findEnvFiles, syncEnvExample } = require('env-audit');

// Scan for hardcoded secrets
const secrets = scanForSecrets('./my-project');

// Find env var usage in source code
const { usages, fileCount } = scanSourceForEnvVars('./my-project');

// Parse env files
const envFiles = findEnvFiles('./my-project');

// Sync .env → .env.example
const result = syncEnvExample('./my-project');
```

## License

MIT © [Zachary Lyons](https://github.com/zacharylyonstx)
