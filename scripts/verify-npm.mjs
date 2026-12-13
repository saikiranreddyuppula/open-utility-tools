// Run outside the workspace so local links cannot mask missing npm exports.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const catalog = JSON.parse(readFileSync(new URL('../public/catalog.json', import.meta.url)));
const dir = mkdtempSync(join(tmpdir(), 'utility-consumer-'));
const exec = (cmd, ...args) => execFileSync(cmd, args, { cwd: dir, stdio: 'inherit' });
try {
  exec('npm', 'install', '--prefix', dir, '--ignore-scripts', '--no-audit', '--no-fund',
    process.argv[2] || catalog.package + '@' + catalog.packageVersion);
  copyFileSync(new URL('../public/catalog.json', import.meta.url), join(dir, 'catalog.json'));
  exec('node', '--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { text, math, color } from '@open-utility-tools/core';
    import { addBusinessDays } from '@open-utility-tools/core/time/add-business-days';
    assert.equal(text.cases.kebab('Open Utility Tools'), 'open-utility-tools');
    assert.equal(math.evaluateExpression('2 * (12 + 8)'), 40);
    assert.equal(addBusinessDays('2026-06-01', 10).date, '2026-06-15');
    assert.equal(color.contrastRatio(color.parseColor('#111827'), color.parseColor('#ffffff')).toFixed(2), '17.74');
    import { discover, describe, run } from '@open-utility-tools/core/agent';
    import { readFileSync } from 'node:fs';
    const catalog = JSON.parse(readFileSync('catalog.json'));
    assert.equal(JSON.parse(readFileSync('node_modules/@open-utility-tools/core/package.json')).version, catalog.packageVersion);
    assert.deepEqual(catalog.agentOperations, discover());
    for (const { slug, example } of catalog.agentOperations) {
      assert.deepEqual(run(slug, example.input), { ok: true, value: example.output });
    }
    const counts = {};
    for (const row of catalog.tools) {
      const spec = describe(row.slug);
      if (row.websiteOnly) assert(!spec || spec.capability === 'metadata', row.slug);
      assert.equal(row.capability, row.websiteOnly ? 'web-only' : spec?.capability ?? 'web-only', row.slug);
      counts[row.capability] = (counts[row.capability] ?? 0) + 1;
      if (spec) assert.equal((await import(row.metadataImportPath)).tool.slug, row.slug);
      else assert.equal(row.metadataImportPath, null);
      if (row.capability === 'agent' || row.capability === 'direct') {
        const path = row.capability === 'agent' ? catalog.package + '/agent' : spec.importPath;
        assert.equal(row.packageImportPath, path);
        assert.equal(typeof (await import(path))[row.packageExport], 'function', path + '#' + row.packageExport);
      } else {
        assert.equal(row.packageImportPath, null);
        assert.equal(row.packageExport, null);
      }
    }
    console.log(catalog.packageVersion, counts);
  `);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
