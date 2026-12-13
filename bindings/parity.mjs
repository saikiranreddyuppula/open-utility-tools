import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { agent, tools, text, developerTools, math } from '@open-utility-tools/core';
import { addBusinessDays } from '@open-utility-tools/core/time/add-business-days';
import { probe, convert } from '@open-utility-tools/core/image';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../packages');
const image = join(root, 'core/test/fixtures/sample-1200x630.png');
const goModule = 'github.com/saikiranreddyuppula/open-utility-tools/packages/go';
const version = JSON.parse(readFileSync(join(here, 'package.json'))).devDependencies['@open-utility-tools/core'];
const released = process.argv[2]?.replace(/^--released-/, '');
assert(!released || ['python', 'rust', 'java', 'go'].includes(released), 'Unknown consumer');
const cwd = mkdtempSync(join(tmpdir(), 'utility-parity-'));
const exec = (cmd, ...args) => execFileSync(cmd, args, {
  cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], timeout: 240000,
});
const copy = (src, dest) => copyFileSync(join(here, 'consumers', src), join(cwd, dest));
const write = (path, content) => writeFileSync(join(cwd, path), content);
const bindings = await import('data:text/javascript;base64,' +
  gunzipSync(readFileSync(join(root, 'go/core.mjs.gz'))).toString('base64'));
const invoke = async (op, ...args) => {
  const response = JSON.parse(await bindings.execute(JSON.stringify({ op, args })));
  if (response.error) throw Error(response.error.message);
  return response.value;
};

const index = await invoke('exports');
for (const key of [...index.methods, ...index.references]) {
  const [path, name] = key.split('#');
  const mod = path === 'text/cases' ? text.cases : await import('@open-utility-tools/core/' + path);
  if (index.methods.includes(key)) assert.equal(typeof mod[name], 'function', key);
  else assert.deepEqual(await invoke('call', path, name), mod[name], key);
}
for (const slug of index.specialists) {
  assert.deepEqual(await invoke('definition', slug), developerTools.getDeveloperToolDefinition(slug));
  const fields = developerTools.getDefaultDeveloperToolValues(developerTools.getDeveloperToolDefinition(slug));
  assert.deepEqual(await invoke('developer', slug, fields), await developerTools.runDeveloperTool(slug, fields), slug);
}
for (const [op, args] of [['call', ['math', 'constructor']], ['developer', ['not-supported', {}]]]) {
  await assert.rejects(invoke(op, ...args), /Unsupported/);
}
const catalog = await invoke('catalog');
assert.equal(catalog.length, tools.TOOL_CATALOG.length);
for (const entry of catalog) {
  const { binding, capability, packageExport, ...metadata } = entry;
  assert.deepEqual(metadata, tools.getToolBySlug(entry.slug));
  assert.equal(capability === 'web-only' ? 'metadata' : capability, agent.describe(entry.slug).capability);
  if (binding === 'direct') assert(index.methods.includes(entry.coreImportPath.split('/core/')[1] + '#' + packageExport));
  if (binding === 'developer') assert(index.specialists.includes(entry.slug));
}
console.log('Verified exports:', index.methods.length, 'methods,', index.references.length, 'references,',
  index.specialists.length, 'specialists and', catalog.length, 'catalog rows');
const samples = agent.discover();
const expected = [
  samples, agent.describe('polynomial-evaluator'),
  ...samples.map(s => agent.run(s.slug, s.example.input)),
  agent.run('roman-numerals', { value: 0 }), agent.run('unknown', {}),
  agent.run('age-calculator', {}), math.toRoman(42),
  addBusinessDays('2026-06-05', 1, { holidays: ['2026-06-08'] }),
  text.cases.kebab('Main List'), await developerTools.runDeveloperTool('asyncapi-validator-preview', {}),
  await probe(await convert(readFileSync(image), { format: 'png', maxWidth: 40 })),
  tools.TOOL_CATALOG.length, index,
];
function check(lang, output) {
  const actual = JSON.parse(output);
  assert.equal(actual.length, expected.length);
  actual.forEach((value, i) => assert.deepEqual(value, expected[i], lang + ' case ' + i));
  console.log(lang, expected.length, 'npm comparisons passed');
}

try {
  copyFileSync(image, join(cwd, 'sample.png'));
  if (!released || released === 'python') {
    copy('python.py', 'consumer.py');
    exec('python3', '-m', 'venv', 'env');
    const python = join(cwd, 'env/bin/python');
    if (released) exec(python, '-I', '-m', 'pip', '--isolated', 'install', '--no-cache-dir',
      '--index-url', 'https://pypi.org/simple', 'open-utility-tools==' + version);
    else exec(python, '-m', 'pip', 'install', '--no-index', join(root, 'python/dist/open_utility_tools-' + version + '-py3-none-any.whl'));
    check('Python', exec(python, '-I', 'consumer.py'));
  }
  if (!released || released === 'rust') {
    mkdirSync(join(cwd, 'src'));
    copy('rust.rs', 'src/main.rs');
    if (!released) exec('tar', 'xf', join(root, 'rust/target/package/open-utility-tools-' + version + '.crate'));
    write('Cargo.toml', '[package]\nname="consumer"\nversion="0.1.0"\nedition="2021"\n[dependencies]\nopen-utility-tools=' +
      (released ? '"=' + version + '"' : '{path="open-utility-tools-' + version + '"}') + '\n');
    check('Rust', exec('cargo', 'run', '--quiet'));
  }
  if (!released || released === 'java') {
    copy('Consumer.java', 'Consumer.java');
    const repo = '-Dmaven.repo.local=' + join(cwd, 'maven');
    if (!released) exec('mvn', '-B', '-q', repo, '-f', join(root, 'java/pom.xml'), 'install');
    write('pom.xml', `<project><modelVersion>4.0.0</modelVersion>
      <groupId>example</groupId><artifactId>consumer</artifactId><version>1</version>
      <dependencies><dependency><groupId>io.github.saikiranreddyuppula</groupId>
      <artifactId>open-utility-tools</artifactId><version>${version}</version></dependency></dependencies></project>`);
    exec('mvn', '-B', '-q', repo, 'dependency:build-classpath', '-Dmdep.outputFile=classpath');
    check('Java', exec('java', '-cp', readFileSync(join(cwd, 'classpath'), 'utf8').trim(), 'Consumer.java'));
  }

  if (!released || released === 'go') {
    copy('go.go', 'main.go');
    exec('go', 'mod', 'init', 'example.com/consumer');
    if (!released) exec('go', 'mod', 'edit', '-replace=' + goModule + '=' + join(root, 'go'));
    exec('go', 'get', goModule + '@v' + version);
    check('Go', exec('go', 'run', 'main.go'));
  }
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
