// Refresh only after a verified release. Website builds consume this pinned
// snapshot offline; adding a website tool never invents a published import.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Pass an exact release version.');
const cwd = mkdtempSync(join(tmpdir(), 'core-mapping-'));
try {
  execFileSync('npm', ['install', '--prefix', cwd, '--ignore-scripts', '--no-audit', '--no-fund',
    process.argv[3] || '@open-utility-tools/core@' + version], { cwd });
  const data = JSON.parse(execFileSync('node', ['--input-type=module', '-e', `
    import { readFileSync } from 'node:fs';
    import { TOOL_CATALOG } from '@open-utility-tools/core/tools';
    import { discover } from '@open-utility-tools/core/agent';
    import { DEVELOPER_TOOL_DEFINITIONS } from '@open-utility-tools/core/developer-tools';
    const pkg = JSON.parse(readFileSync('node_modules/@open-utility-tools/core/package.json'));
    console.log(JSON.stringify({
      version: pkg.version,
      metadata: TOOL_CATALOG.map(t => t.category + '/' + t.slug),
      developers: DEVELOPER_TOOL_DEFINITIONS.map(t => t.slug),
      operations: discover()
    }));
  `], { cwd, encoding: 'utf8' }));
  if (data.version !== version) throw Error('Unexpected version');
  const { metadata, ...runtime } = data;
  writeFileSync(new URL('./published-tools.json', import.meta.url), JSON.stringify(metadata, null, 2) + '\n');
  writeFileSync(new URL('../lib/published-core.json', import.meta.url), JSON.stringify(runtime, null, 2) + '\n');
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
