// Run against the static export with a localhost or HTTPS origin for the clipboard.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';

const base = process.env.SITE_URL || 'http://127.0.0.1:4321';
const file = (name, data) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(data) });
const csv = (text) => file('input.csv', text);
const cases = [
  {
    slug: 'batch-file-renamer',
    example: 'may.txt',
    files: [file('A.BIN', [0, 255, 8]), file('B.TXT', 'café')],
    bad: [file('A', '1'), file('a', '2')],
    error: /Two files/,
    filename: 'renamed.zip',
    entries: { 'a.bin': [0, 255, 8], 'b.txt': 'café' },
  },
  {
    slug: 'duplicate-file-finder',
    example: 'Group 1',
    files: [file('a', 'AB'), file('b', 'BA'), file('c', 'AB')],
    bad: [file('only', 'AB')],
    error: /Choose 2/,
    filename: 'duplicates.txt',
    contents: '1 extra copy · 2 bytes\n3 files checked\n\nGroup 1 · 2 bytes each\n#1  "a"\n#3  "c"',
  },
  {
    slug: 'text-file-to-utf8',
    example: 'Café',
    files: [file('test.txt', [254, 255, 0, 65, 0, 13, 0, 10, 0x20, 0xac])],
    bad: [file('broken.txt', [255, 254, 1])],
    error: /Invalid UTF-16LE/,
    filename: 'utf8.txt',
    contents: 'A\r\n€',
  },
  {
    slug: 'merge-csv-files',
    example: 'June,7',
    files: [csv('id,n\r\n01,"A,B"'), file('second.csv', 'n,id\n"x""y",02')],
    bad: [csv('id,n\n1,2'), file('oops.csv', 'id,x\n1,2')],
    error: /match the header/,
    filename: 'merged.csv',
    contents: 'id,n\r\n01,"A,B"\r\n02,"x""y"',
  },
  {
    slug: 'split-csv-file',
    example: 'part-001-East.csv',
    files: [csv('region,id\nA,01\nB,02\nA,"two\nlines"')],
    bad: [csv('region,id\nA,"x')],
    error: /Close the quote/,
    filename: 'parts.zip',
    entries: {
      'part-001-A.csv': 'region,id\r\nA,01\r\nA,"two\nlines"',
      'part-002-B.csv': 'region,id\r\nB,02',
    },
  },
];

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const width of [375, 1366]) {
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    for (const t of cases) {
      const response = await page.goto(base + '/tools/' + t.slug + '/', { waitUntil: 'networkidle' });
      assert.equal(response.status(), 200);
      const panel = page
        .locator('section')
        .filter({ has: page.locator('input[type=file]') })
        .last();
      const choose = panel.locator('input[type=file]');
      const example = panel.getByRole('button', { name: 'Example', disabled: false });
      const download = panel.getByRole('button', { name: /^Download/ });
      const result = panel.locator('[data-result]');
      await example.waitFor();
      await example.focus();
      await page.keyboard.press('Enter');
      await result.waitFor();
      assert.ok((await result.textContent()).includes(t.example));
      await page.context().setOffline(true);
      await choose.setInputFiles(t.files);
      await result.waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      if (t.filename === 'duplicates.txt') {
        await panel.getByRole('button', { name: 'Copy report' }).press('Enter');
        assert.equal(await page.evaluate(() => navigator.clipboard.readText()), t.contents);
      }
      if (process.env.SCREEN_DIR)
        await page.screenshot({ path: process.env.SCREEN_DIR + '/' + t.slug + width + '.png' });
      const pending = page.waitForEvent('download');
      await download.press('Enter');
      const saved = await pending;
      assert.equal(saved.suggestedFilename(), t.filename);
      const bytes = readFileSync(await saved.path());
      if (t.entries) {
        const files = unzipSync(bytes);
        assert.deepEqual(Object.keys(files), Object.keys(t.entries));
        for (const [name, value] of Object.entries(t.entries))
          assert.deepEqual(Buffer.from(files[name]), Buffer.from(value));
      } else assert.deepEqual(bytes, Buffer.from(t.contents));

      await choose.setInputFiles(t.bad);
      const alert = panel.getByRole('alert');
      await alert.waitFor();
      assert.match(await alert.innerText(), t.error);
      assert.ok(await download.isDisabled());
      assert.equal(await result.count(), 0);
      assert.equal(await panel.getByRole('button', { name: 'Copy report' }).count(), 0);
      await panel.getByRole('button', { name: 'Clear' }).press('Space');
      assert.equal(await alert.count(), 0);
      assert.ok(await download.isDisabled());
      await page.context().setOffline(false);
      console.log(width, t.slug, 'passed');
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
