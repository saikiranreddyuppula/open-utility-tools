import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const base = dirname(fileURLToPath(import.meta.url));
const pkg = join(base, 'node_modules/@open-utility-tools/core');
const manifest = JSON.parse(readFileSync(join(pkg, 'package.json')));
const modules = Object.keys(manifest.exports)
  .filter(key => key.startsWith('./time/') || [
    './text', './math', './data', './color', './generators', './web', './time', './tools', './agent',
  ].includes(key));

// Bundle actual shipped JS. Replace only the image asset loader: file-relative
// imports cannot resolve inside a compressed in-memory ES module.
const image = readFileSync(join(pkg, 'dist/image/index.js'), 'utf8');
const marker = '// src/image/convert.ts';
if (!image.includes(marker)) throw Error('Review imaging loader for this core version');
const result = await build({
  absWorkingDir: base,
  entryPoints: ['runtime.mjs'], bundle: true, platform: 'node', target: 'node20',
  format: 'esm', minify: true, write: false, charset: 'ascii',
  plugins: [{
    name: 'published-core',
    setup(builder) {
      builder.onResolve({ filter: /^binding:capabilities$/ }, () => ({ path: 'site', namespace: 'catalog' }));
      builder.onLoad({ filter: /.*/, namespace: 'catalog' }, () => {
        const catalog = JSON.parse(readFileSync(join(base, '../public/catalog.json')));
        if (catalog.packageVersion !== manifest.version) throw Error('Core version mismatch');
        const rows = catalog.tools.map(({ slug, capability, packageExport }) => ({ slug, capability, packageExport }));
        return { contents: JSON.stringify(rows), loader: 'json' };
      });
      builder.onResolve({ filter: /^binding:modules$/ }, () => ({ path: 'modules', namespace: 'binding' }));
      builder.onLoad({ filter: /.*/, namespace: 'binding' }, () => ({
        resolveDir: base,
        contents: modules.map((key, i) =>
          "import * as m" + i + " from '" + manifest.name + key.slice(1) + "';").join('\n') +
          '\nexport default {' + modules.map((key, i) => JSON.stringify(key.slice(2)) + ':m' + i).join(',') + '};',
      }));
      builder.onLoad({ filter: /image[\\/]index\.js$/ }, () => ({
        resolveDir: join(pkg, 'wasm/imaging'),
        contents: `import * as wasm from './imaging.js';
          import bytes from './imaging_bg.wasm';
          let ready = false;
          async function loadImaging() {
            if (!ready) { wasm.initSync({ module: bytes }); wasm.start(); ready = true; }
            return wasm;
          }
          ` + image.slice(image.indexOf(marker)),
      }));
    },
  }],
  loader: { '.wasm': 'binary' },
});
const bundle = gzipSync(result.outputFiles[0].contents, { level: 9 });
// RFC 1952 OS field: avoid platform-specific gzip headers on macOS vs Linux.
bundle[9] = 255;
for (const language of ['go', 'rust', 'python/open_utility_tools', 'java/src/main/resources']) {
  const dir = join(base, '../packages', language);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'core.mjs.gz'), bundle);
}
console.log(manifest.version, modules.length, 'modules plus image and specialist adapters;', bundle.length, 'bytes');
