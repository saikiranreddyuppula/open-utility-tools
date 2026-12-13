import { copyFileSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, 'package.json')));
const cwd = mkdtempSync(join(tmpdir(), 'core-package-'));
const exec = (cmd, ...args) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });
try {
  const source = process.argv.includes('--published')
    ? pkg.name + '@' + pkg.version
    : join(cwd, execFileSync('npm', ['pack', '--silent', '--pack-destination', cwd],
        { cwd: root, encoding: 'utf8' }).trim());
  exec('npm', 'install', '--prefix', cwd, '--ignore-scripts', '--no-audit', '--no-fund',
    'previous-core@npm:@open-utility-tools/core@0.2.0', source);
  for (const file of ['consumer.mjs', 'consumer.mts']) {
    copyFileSync(join(root, 'test', file), join(cwd, file));
  }
  exec('node', 'consumer.mjs');
  exec('bun', 'consumer.mjs');
  exec(resolve(root, '../../node_modules/.bin/tsc'), '--strict', '--module', 'nodenext',
    '--target', 'es2022', '--noEmit', 'consumer.mts');
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
