// Run outside the workspace so local links cannot mask missing npm exports.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const catalog = JSON.parse(readFileSync(new URL('../public/catalog.json', import.meta.url)));
const dir = mkdtempSync(join(tmpdir(), 'utility-consumer-'));
const exec = (cmd, ...args) => execFileSync(cmd, args, { cwd: dir, stdio: 'inherit' });
try {
  exec('npm', 'install', '--prefix', dir, '--ignore-scripts', '--no-audit', '--no-fund',
    catalog.package + '@' + catalog.packageVersion);
  const mappings = catalog.tools.filter(t => t.capability === 'callable')
    .map(t => [t.packageImportPath, t.packageExport]);
  exec('node', '--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { text, math, color } from '@open-utility-tools/core';
    import { addBusinessDays } from '@open-utility-tools/core/time/add-business-days';
    assert.equal(text.cases.kebab('Open Utility Tools'), 'open-utility-tools');
    assert.equal(math.evaluateExpression('2 * (12 + 8)'), 40);
    assert.equal(addBusinessDays('2026-06-01', 10).date, '2026-06-15');
    assert.equal(color.contrastRatio(color.parseColor('#111827'), color.parseColor('#ffffff')).toFixed(2), '17.74');
    for (const [path, name] of ${JSON.stringify(mappings)}) {
      assert.equal(typeof (await import(path))[name], 'function', path + '#' + name);
    }
  `);
  console.log(catalog.packageVersion, mappings.length, 'callable mappings checked');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
