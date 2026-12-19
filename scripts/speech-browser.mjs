// SITE_URL=http://127.0.0.1:4321 CHROMIUM_PATH=/usr/bin/chromium node scripts/speech-browser.mjs
import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const base = process.env.SITE_URL || 'http://127.0.0.1:4321';
const engine = process.env.BROWSER || 'chromium';
const browser = await { chromium, firefox, webkit }[engine].launch({
  executablePath: engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
});
const button = (p, name) => p.getByRole('button', { name, exact: true });
const upload = (p, name, content) =>
  p
    .locator('main input[type=file]')
    .first()
    .setInputFiles({
      name,
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(content),
    });
const noOverflow = async (p) =>
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

async function exercise(width, pdf) {
  const p = await browser.newPage({ viewport: { width, height: 870 }, serviceWorkers: 'block' });
  const slug = pdf ? 'pdf-to-speech' : 'text-to-speech';
  const errors = [];
  const traffic = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (r.url().startsWith('http')) traffic.push([r.method(), r.url()]);
  });
  p.setDefaultTimeout(20000);
  try {
    await p.goto(base + '/tools/' + slug + '/');
    const field = p.locator('#script');
    const alert = p.locator('section [role=alert]');
    await p.locator('#script:enabled').waitFor();
    await button(p, 'Example').press('Enter');
    await p.waitForFunction(() => document.querySelector('#script').value.includes('Eastside'));
    assert.match(await field.inputValue(), /Thursdays/);
    await noOverflow(p);
    if (pdf) {
      await p.getByLabel('From page').fill('2');
      assert.equal(await field.inputValue(), '');
      await button(p, 'Extract pages').click();
      await p.waitForFunction(() => document.querySelector('#script').value.includes('Thursdays'));
      assert.doesNotMatch(await field.inputValue(), /Eastside/);
      await p.getByLabel('To page').fill('1');
      assert.match(await alert.innerText(), /in order/);
      await upload(p, 'library.pdf', readFileSync('public/examples/library.pdf'));
      await p.waitForFunction(() => document.querySelector('#script').value.includes('Eastside'));
    } else {
      await upload(p, 'notes.txt', 'Hello, this sentence comes from the local text file.');
      await p.waitForFunction(() => document.querySelector('#script').value.startsWith('Hello'));
      if (engine === 'chromium') {
        await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
        await button(p, 'Copy text').click();
        assert.equal(await p.evaluate(() => navigator.clipboard.readText()), await field.inputValue());
      }
    }
    assert(!traffic.some(([, url]) => url.endsWith('.wasm')), 'early WASM download');
    await p.getByRole('combobox', { name: 'Voice' }).selectOption(pdf ? 'rms' : 'slt');
    await button(p, 'Create audio').press('Enter');
    await button(p, 'Download WAV').waitFor();
    await noOverflow(p);
    const pending = p.waitForEvent('download');
    await button(p, 'Download WAV').press('Enter');
    const saved = await pending;
    assert.equal(saved.suggestedFilename(), 'narration.wav');
    if (process.env.SCREEN_DIR && pdf && width === 375)
      await saved.saveAs(process.env.SCREEN_DIR + '/' + engine + '-library.wav');
    const bytes = readFileSync(await saved.path());
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WAVE');
    assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
    assert.equal(bytes.readUInt32LE(40), bytes.length - 44);
    assert.equal(bytes.readUInt32LE(24), 16000);
    assert(bytes.length > 32044 && bytes.subarray(44).some((byte) => byte > 16));
    const duration = await p.locator('audio').evaluate(async (el) => {
      await el.play();
      el.pause();
      return el.duration;
    });
    assert(Math.abs(duration - (bytes.length - 44) / 32000) < 0.02);
    if (process.env.SCREEN_DIR)
      await p.screenshot({
        path: process.env.SCREEN_DIR + '/' + engine + slug + width + '.png',
        fullPage: true,
      });
    if (engine === 'chromium') {
      await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
      const issues = await p.evaluate(async () =>
        (
          await window.axe.run('main section:has(#script)')
        ).violations.map((v) => [v.id, v.nodes.map((n) => n.html.slice(0, 90))]),
      );
      assert.deepEqual(issues, []);
    }
    await field.fill('Hello 世界');
    assert.equal(await p.locator('audio').count(), 0);
    await button(p, 'Create audio').click();
    assert.match(await alert.innerText(), /English/);
    await upload(p, pdf ? 'bad.pdf' : 'bad.txt', [255, 254]);
    await p.getByText(pdf ? /valid PDF file/ : /Choose a UTF-8/).waitFor();
    assert.equal(await field.inputValue(), '');
    assert(await button(p, 'Create audio').isDisabled());
    if (pdf) {
      const blank = readFileSync('public/examples/library.pdf', 'binary').replace(/\([^\n]*?\) Tj/g, (s) =>
        ' '.repeat(s.length),
      );
      await upload(p, 'scan.pdf', blank);
      await p.getByText(/No selectable text/).waitFor();
    }
    assert.deepEqual(
      traffic.filter(
        ([method, url]) => !['GET', 'HEAD'].includes(method) || new URL(url).origin !== new URL(base).origin,
      ),
      [],
    );
    assert.deepEqual(errors, []);
    console.log(engine, width, slug, bytes.length, 'bytes', duration, 'seconds passed');
  } catch (e) {
    console.error(
      engine,
      slug,
      width,
      await p
        .locator('main section')
        .first()
        .innerText()
        .catch(() => ''),
      errors,
    );
    throw e;
  } finally {
    await p.close();
  }
}

try {
  for (const width of [375, 1366]) {
    await exercise(width, false);
    await exercise(width, true);
  }
} finally {
  await browser.close();
}
