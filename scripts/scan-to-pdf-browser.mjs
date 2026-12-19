import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

// Synthetic scan: dark and light swatches plus a transparent stripe.
const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="80">
  <path fill="#202020" d="M0 0h80v80H0z"/><path fill="#606060" d="M80 0h80v80H80z"/>
  <path fill="#e0e0e0" d="M160 0h80v80h-80z"/>
</svg>`);
const scan = { name: 'fixture.svg', mimeType: 'image/svg+xml', buffer: svg };
const bad = { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a png') };
const origin = process.env.SITE_URL || 'http://127.0.0.1:4321';
const dir = mkdtempSync(join(tmpdir(), 'scan-to-pdf-'));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

try {
  for (const width of [390, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.goto(origin + '/tools/image-threshold-bw/', { waitUntil: 'networkidle' });
    const input = page.locator('main input[type=file]');
    const preview = page.getByRole('img', { name: 'black and white result' });
    const pngLink = page.getByRole('link', { name: 'Download PNG', exact: true });
    await input.setInputFiles(scan);
    try {
      await pngLink.waitFor();
    } catch (error) {
      throw new Error(JSON.stringify({ viewport: width, errors, body: (await page.locator('main').innerText()).slice(0, 1200) }), { cause: error });
    }
    await input.setInputFiles(bad);
    await page.getByText('Could not load image. Try a JPG or PNG.', { exact: true }).waitFor();
    assert.equal(await pngLink.count(), 0);
    assert.equal(await preview.count(), 0);

    await input.setInputFiles(scan);
    await pngLink.waitFor();
    const firstUrl = await pngLink.getAttribute('href');
    const swap = page.getByRole('checkbox', { name: 'Swap black/white' });
    await swap.check();
    await swap.uncheck();
    await pngLink.waitFor();
    assert.notEqual(await pngLink.getAttribute('href'), firstUrl);
    const readPixels = () => preview.evaluate(async (img) => {
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return [canvas.width, canvas.height, ...[40, 120, 200, 280].map(x => [...ctx.getImageData(x, 40, 1, 1).data])];
    });
    assert.deepEqual(await readPixels(), [320, 80, [0,0,0,255], [0,0,0,255], [255,255,255,255], [255,255,255,255]]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

    const pngPath = join(dir, `threshold-${width}.png`);
    const [downloadPng] = await Promise.all([page.waitForEvent('download'), pngLink.click()]);
    await downloadPng.saveAs(pngPath);
    const png = readFileSync(pngPath);
    assert.equal(png.readUInt32BE(16), 320);
    assert.equal(png.readUInt32BE(20), 80);

    await page.getByRole('link', { name: 'Next: Image to PDF' }).click();
    await page.waitForURL('**/tools/image-to-pdf/');
    const pdfInput = page.locator('main input[type=file]');
    await pdfInput.setInputFiles(pngPath);
    const margin = page.getByRole('spinbutton', { name: 'Margin' });
    await margin.fill('200');
    await page.getByRole('button', { name: 'Create PDF' }).click();
    await page.getByText(/Margin is too large/).waitFor();
    const pdfButton = page.getByRole('button', { name: 'Download PDF' });
    assert.equal(await pdfButton.count(), 0);
    await page.getByRole('combobox', { name: 'Page size' }).click();
    await page.getByRole('option', { name: 'Fit to image' }).click();
    await page.getByRole('combobox', { name: 'Format' }).click();
    await page.getByRole('option', { name: 'PNG (lossless)' }).click();
    await page.getByRole('button', { name: 'Create PDF' }).click();
    await page.getByText('PDF ready to download.', { exact: true }).waitFor();
    const [downloadPdf] = await Promise.all([page.waitForEvent('download'), pdfButton.click()]);
    const pdfPath = join(dir, `scan-${width}.pdf`);
    await downloadPdf.saveAs(pdfPath);

    const pdfInfo = execFileSync('pdfinfo', [pdfPath], { encoding: 'utf8' });
    assert.match(pdfInfo, /Pages:\s+1\b/);
    assert.match(pdfInfo, /Page size:\s+320 x 80 pts/);
    const prefix = join(dir, `rendered-${width}`);
    execFileSync('pdftoppm', ['-r', '72', '-singlefile', pdfPath, prefix]);
    const ppm = readFileSync(prefix + '.ppm');
    const header = Buffer.from('P6\n320 80\n255\n');
    assert.deepEqual(ppm.subarray(0, header.length), header);
    for (const [x, color] of [[40,0], [120,0], [200,255], [280,255]]) {
      const pixel = header.length + 3 * (40 * 320 + x);
      assert.deepEqual([...ppm.subarray(pixel, pixel + 3)], [color, color, color]);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    console.log(`${width}px: invalid input, PNG download, and rendered PDF passed`);
    await page.close();
  }
} finally {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
}
