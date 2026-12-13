import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { discover, describe, run } from '@open-utility-tools/core/agent';
import { TOOL_CATALOG } from '@open-utility-tools/core/tools';
import { getDeveloperToolDefinition, getDefaultDeveloperToolValues, runDeveloperTool } from '@open-utility-tools/core/developer-tools';
import { addBusinessDays } from '@open-utility-tools/core/time/add-business-days';

const manifest = name => JSON.parse(readFileSync('node_modules/' + name + '/package.json'));
const pkg = manifest('@open-utility-tools/core');
const old = manifest('previous-core');
for (const key of Object.keys(old.exports)) {
  const path = key.slice(1);
  const previous = await import('previous-core' + path);
  const current = await import(pkg.name + path);
  for (const name of Object.keys(previous)) {
    assert.equal(typeof current[name], typeof previous[name], key + '#' + name);
  }
}
for (const entry of Object.values(pkg.exports)) {
  assert(existsSync('node_modules/' + pkg.name + '/' + entry.types), entry.types);
}
const counts = { agent: 0, direct: 0, metadata: 0 };
for (const tool of TOOL_CATALOG) {
  const entry = await import(tool.packageImportPath);
  assert.deepEqual(entry.tool, tool);
  counts[describe(tool.slug).capability]++;
  if (tool.coreImportPath) {
    const api = await import(tool.coreImportPath);
    if (api.getDeveloperToolDefinition) assert(api.getDeveloperToolDefinition(tool.slug));
    else assert(Object.values(api).some(value => typeof value === 'function'));
  }
}
assert.equal(counts.agent, discover().length);
for (const { slug, example } of discover()) {
  assert.deepEqual(run(slug, example.input), { ok: true, value: example.output });
}
assert.equal(run('polynomial-evaluator', {}).code, 'UNSUPPORTED_TOOL');
assert.equal(run('roman-numerals', { value: 0 }).code, 'INVALID_INPUT');
assert.equal(addBusinessDays('2026-06-01', 10).date, '2026-06-15');
const def = getDeveloperToolDefinition('asyncapi-validator-preview');
const preview = await runDeveloperTool(def.slug, getDefaultDeveloperToolValues(def));
assert(preview.output.length > 0);
console.log(pkg.version, Object.keys(old.exports).length, 'legacy paths;', counts);
