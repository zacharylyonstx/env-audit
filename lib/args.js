'use strict';

function parseArgs(argv) {
  const args = {
    sync: false,
    check: false,
    secrets: false,
    dir: process.cwd(),
    color: true,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case '--sync':
        args.sync = true;
        break;
      case '--check':
        args.check = true;
        break;
      case '--secrets':
        args.secrets = true;
        break;
      case '--dir':
        args.dir = argv[++i] || process.cwd();
        break;
      case '--no-color':
        args.color = false;
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      case '--version':
      case '-v':
        args.version = true;
        break;
    }
  }

  if (process.env.NO_COLOR || process.env.CI) {
    args.color = false;
  }

  return args;
}

module.exports = { parseArgs };
