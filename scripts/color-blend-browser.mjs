import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const origin = process.env.SITE_URL || 'http://127.0.0.1:4321';
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const browser = await chromium.launch();
try {
  for (const width of [375, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.goto(origin + '/tools/color-blend-modes-calculator/');
    const main = page.getByRole('main');
    const base = main.getByRole('textbox', { name: 'Base color' });
    const top = main.getByRole('textbox', { name: 'Blend color' });
    const mode = main.getByRole('combobox', { name: 'Blend mode' });
    const copies = main.getByRole('button', { name: /^Copy\b/ });
    const alerts = main.getByRole('alert');
    const result = main.getByText(/^result #/);
    await result.waitFor();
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
    // Capture writes in this page only, without touching the system clipboard.
    const writes = [];
    await page.exposeFunction('captureCopy', (text) => writes.push(text));
    await page.evaluate(() => { navigator.clipboard.writeText = window.captureCopy; });
    const valid = async (hex) => {
      assert.equal(await result.textContent(), 'result ' + hex);
      assert.equal(await copies.count(), 3);
      assert.equal(await alerts.count(), 0);
      assert.equal(await main.locator('[aria-invalid="true"]').count(), 0);
    };
    const invalid = async (field, value) => {
      await field.fill(value);
      assert.equal(await field.getAttribute('aria-invalid'), 'true', value);
      assert.ok(await field.evaluate((el) => el.getAttribute('aria-describedby').split(' ')
        .some((id) => document.getElementById(id)?.getAttribute('role') === 'alert')));
      assert.equal(await result.count(), 0, value);
      assert.equal(await main.getByText('Blended result', { exact: true }).count(), 0);
      assert.equal(await copies.count(), 0, value);
      assert.doesNotMatch(await main.innerText(), /NaN/);
    };

    assert.equal(await mode.innerText(), 'Multiply');
    assert.equal(await base.inputValue(), '#3498db');
    assert.equal(await top.inputValue(), '#e67e22');
    await valid('#2f4b1d');
    await base.fill('#ffffff');
    await top.fill('#aabbcc');
    await valid('#aabbcc');
    await main.getByRole('button', { name: 'Copy HEX', exact: true }).click();
    for (const bad of [
      '#ggg', '#azbycx', '#rgb(1,2,3)', '', 'constructor', 'rgb(10,,20,30)', 'rgb(10 20,30)',
      'rgb(10,20,30,)', 'rgb(10 20 30 1)', 'rgb(10/20/30)', 'rgb(10,20,30)more',
      'rgba(1,2,3,1,0)', 'rgb(256,0,0)', 'rgb(-1,0,0)', 'rgb(0x10,0,0)', 'rgb(1e999 0 0)',
      'rgba(255,0,0,0)', 'rgba(1,2,3,bad)', 'rgba(1,2,3,2)', 'rgb(1 2 3 / 50%)', '#abcd', '#12345600',
    ]) {
      await invalid(top, bad);
      await invalid(base, bad);
      assert.equal(await alerts.count(), 2);
      await top.fill('#abc');
      assert.equal(await alerts.count(), 1);
      assert.equal(await copies.count(), 0);
      await base.fill('WHITE');
      await valid('#aabbcc');
    }
    await invalid(top, 'rgba(255,0,0,0.5)');
    const guide = main.locator('#blend-help').getByRole('link', { name: 'Alpha Blend Over Background' });
    assert.equal(await guide.getAttribute('href'), '/tools/alpha-blend-over-background/');
    await audit();
    await top.fill('rgba(255,0,0,1)');
    await valid('#ff0000');
    await main.getByRole('button', { name: 'Copy HEX', exact: true }).click();
    await main.getByRole('button', { name: 'Copy RGB' }).click();
    await main.getByRole('button', { name: 'Copy HEX and RGB', exact: true }).click();
    assert.deepEqual(writes, ['#aabbcc', '#ff0000', 'rgb(255, 0, 0)', '#ff0000 / rgb(255, 0, 0)']);
    for (const value of ['#ABC', ' #AAbbCC ', 'rgb(170, 187, 204)', 'RGB(170 187 204 / 100%)',
      'rgba(170 187 204 / 1.0)', 'rgb(170 187 204)']) {
      await top.fill(value);
      await valid('#aabbcc');
    }
    await audit();
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, 'passed: both fields, recovery, Copy, alpha guidance and axe');
  }
} finally {
  await browser.close();
}
