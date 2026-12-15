import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const origin = process.env.SITE_URL || 'http://127.0.0.1:4321';
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const browser = await chromium.launch();
try {
  for (const width of [375, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    await page.goto(origin + '/');
    const main = page.getByRole('main');
    await page.getByRole('textbox', { name: 'Search tools', exact: true }).last().fill('hue rotate');
    await main.locator('a[href="/tools/hue-rotate-calculator/"]').first().click();
    await page.waitForURL('**/tools/hue-rotate-calculator/');
    const input = main.getByRole('textbox', { name: 'Color (HEX or RGB)' });
    const copies = main.getByRole('button', { name: /^Copy\b/ });
    const alert = main.getByRole('alert');
    const hex = main.getByText(/^#[0-9a-f]{6}$/);
    await input.waitFor();
    await page.addScriptTag({ path: axe });
    const audit = async () => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      const violations = await page.evaluate(async () => {
        const report = await window.axe.run('main', {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        });
        return report.violations.map((v) => [v.id, v.nodes[0].target]);
      });
      assert.deepEqual(violations, []);
    };
    const copy = async (name, expected) => {
      // Use the real Clipboard API in the isolated headless browser, not a mocked writer.
      const button = main.getByRole('button', { name, exact: true });
      await button.focus();
      await page.keyboard.press('Enter');
      await button.locator('svg.lucide-check').waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected);
    };
    const valid = async () => {
      assert.equal(await input.getAttribute('aria-invalid'), 'false');
      assert.equal(await alert.count(), 0);
      assert.equal(await copies.count(), 10);
      assert.deepEqual(await hex.allTextContents(), ['#0a141e', '#140a1e', '#181020']);
    };
    assert.equal(await input.inputValue(), '#3b82f6');
    assert.equal(await main.getByRole('slider', { name: 'Hue rotation' }).getAttribute('aria-valuenow'), '60');
    assert.deepEqual(await hex.allTextContents(), ['#3b82f6', '#af3bf6', '#c559f0']);
    await input.fill('rgb(10,20,30)');
    await valid();
    await copy('Copy Base HEX', '#0a141e');
    for (const bad of [
      'rgb(10,,20,30)', 'rgb(10,20,30) garbage', 'rgba(10,20,30,0)', 'rgb(10 20 30 / 50%)',
      'rgba(10,20,30,0.5)', 'rgb(10,20,30', 'rgb(10,20,30,)', 'rgb(10 20,30)', 'rgb(10 20 30 1)',
      'rgb(10,20,30,1,0)', 'rgba(10,20,30,2)', 'rgb(10 20 30 / 1 / 1)', 'rgb(256,0,0)',
      'rgb(-1,0,0)', 'rgb(10.2.3,20,30)', '#0a141e00', '#abc8', '#ggg', 'not a color', '',
    ]) {
      await input.fill(bad);
      assert.equal(await input.getAttribute('aria-invalid'), 'true', bad);
      assert.equal(await input.getAttribute('aria-describedby'), 'hue-error hue-help');
      assert.match(await alert.innerText(), /opaque HEX or RGB/);
      assert.equal(await copies.count(), 0, bad);
      assert.equal(await hex.count(), 0, bad);
      assert.equal(await main.getByText('True HSL hue rotation', { exact: true }).count(), 0);
      assert.equal(await main.getByText(/^filter: hue-rotate/).count(), 0);
      if (bad === 'rgba(10,20,30,0)') {
        const link = main.locator('#hue-help').getByRole('link', { name: 'Alpha Blend Over Background' });
        assert.equal(await link.getAttribute('href'), '/tools/alpha-blend-over-background/');
        await audit();
      }
      await input.fill('rgba(10,20,30,1)');
      await valid();
    }
    for (const value of ['0A141E', '#0a141e', 'RGB(10 20 30)', ' rgba(10 20 30 / 100%) ', 'rgb(9.6,20,30)']) {
      await input.fill(value);
      await valid();
    }
    await copy('Copy True HSL hue rotation HEX', '#140a1e');
    await copy('Copy CSS filter: hue-rotate(60deg) HEX', '#181020');
    await copy('Copy CSS filter function', 'hue-rotate(60deg)');
    await copy('Copy CSS filter declaration', 'filter: hue-rotate(60deg);');
    await audit();
    for (const value of ['#abc', 'ABC']) {
      await input.fill(value);
      await copy('Copy Base HEX', '#aabbcc');
    }
    await input.fill('bad color');
    await input.fill('rgb(10,20,30)');
    await copy('Copy Base HEX', '#0a141e');
    const cases = [
      ['#3b82f6', 60, '#af3bf6'],
      ['#010000', 120, '#000100'],
      ['#fffffe', 120, '#feffff'],
      ['#808080', -90, '#808080'],
      ['rgb(9.6,20.1,30.3)', 60, '#140a1e'],
      ['#ff00ff', 120, '#ffff00'],
      ['#ff0000', -60, '#ff00ff'],
      ['#ff0000', 360, '#ff0000'],
      ['#123456', 37],
    ];
    const samples = [];
    for (const [color, angle, expected] of cases) {
      await input.fill(color);
      await main.getByLabel(/^Rotation:/).fill(String(angle));
      const swatches = await hex.allTextContents();
      if (expected) assert.equal(swatches[1], expected, color);
      const hsl = await main.getByText(/^hsl\(/).allTextContents();
      assert.equal(hsl.length, 2);
      for (const [i, title] of ['Base', 'True HSL hue rotation'].entries()) {
        await copy(`Copy ${title} HEX`, swatches[i]);
        await copy(`Copy ${title} HSL`, hsl[i]);
        const copied = await page.evaluate(() => navigator.clipboard.readText());
        const rendered = await page.evaluate((value) => {
          const ctx = document.createElement('canvas').getContext('2d');
          ctx.fillStyle = value;
          return ctx.fillStyle;
        }, copied);
        assert.equal(rendered, swatches[i], `${color} ${angle}: ${title} ${copied}`);
        samples.push({ copied, hex: swatches[i] });
      }
    }
    await audit();
    await page.goto(origin + '/tools/hsl-to-hex/');
    await main.getByRole('textbox', { name: 'HSL / HSLA' }).fill(samples.map((s) => s.copied).join('\n'));
    const output = main.getByRole('textbox', { name: 'Result' });
    await page.waitForFunction(() => document.querySelector('main textarea[readonly]')?.value);
    assert.deepEqual((await output.inputValue()).split('\n'), samples.map((s) => s.hex));
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, 'passed: search, opaque inputs, invalid/recovery, distinct outputs, clipboard and axe');
  }
} finally {
  await browser.close();
}
