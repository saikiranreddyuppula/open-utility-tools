import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const origin = process.env.SITE_URL || 'http://127.0.0.1:4321';
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const browser = await chromium.launch();
try {
  for (const width of [375, 1366]) {
    const page = await browser.newPage({
      viewport: { width, height: 850 }, serviceWorkers: 'block', locale: 'en-US',
    });
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(origin + '/');
    const main = page.getByRole('main');
    await page.getByRole('textbox', { name: 'Search tools', exact: true }).last().fill('horner calculator');
    await main.locator('a[href^="/tools/"]').first().click();
    await page.waitForURL('**/tools/polynomial-evaluator/');
    const coeffs = main.getByLabel(/^Coefficients/i);
    const x = main.getByLabel('x', { exact: true });
    const alert = main.getByRole('alert');
    await coeffs.waitFor();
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
      const button = main.getByRole('button', { name, exact: true });
      await button.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(async (value) => (await navigator.clipboard.readText()) === value, expected);
    };
    const invalid = async (message) => {
      assert.match(await alert.innerText(), message);
      assert.equal(await main.getByRole('button', { name: /^Copy/ }).count(), 0);
      assert.equal(await main.getByText('Evaluation & derivative', { exact: true }).count(), 0);
      assert.doesNotMatch(await main.innerText(), /Infinity|NaN/);
    };

    for (const [operand, expected] of [['2', '0'], ['2.000000001', '1e-9'], ['1.999999999', '-1e-9']]) {
      await x.fill(operand);
      assert.equal(await main.getByRole('status').innerText(), `At x = ${operand}, value ${expected}, derivative 1`);
      await main.getByText(expected, { exact: true }).waitFor();
      await copy(`Copy P(${operand})`, expected);
      await copy('Copy evaluation and derivative',
        `P(x) = x^2 − 3x + 2\nP(${operand}) = ${expected}\nP'(x) = 2x − 3\nP'(${operand}) = 1`);
    }
    await coeffs.fill('1,-4,4');
    await x.fill('2.000000001');
    await main.getByText('2e-9', { exact: true }).waitFor();
    assert.match(await main.getByRole('status').innerText(), /derivative 2e-9$/);
    await copy("Copy P'(2.000000001)", '2e-9');
    await copy('Copy evaluation and derivative',
      "P(x) = x^2 − 4x + 4\nP(2.000000001) = 0\nP'(x) = 2x − 4\nP'(2.000000001) = 2e-9");
    await coeffs.fill('1,0');
    for (const [operand, expected] of [['5e-9', '0.00000001'], ['-5e-324', '-5e-324']]) {
      await x.fill(operand);
      await copy(`Copy P(${operand})`, expected);
    }
    await audit();

    await coeffs.fill('100000000,0');
    await x.fill('0.000000004');
    for (const label of ['P(4e-9)', "P'(4e-9)", 'x = 4e-9']) {
      await main.getByText(label, { exact: true }).waitFor();
    }
    assert.match(await main.getByRole('status').innerText(), /4e-9/);
    await audit();
    await copy('Copy evaluation and derivative', "P(x) = 100000000x\nP(4e-9) = 0.4\nP'(x) = 100000000\nP'(4e-9) = 100,000,000");
    await copy('Copy P(4e-9)', '0.4');
    await copy("Copy P'(4e-9)", '100,000,000');
    await x.fill('-0.12345678912345678');
    await main.getByText('P(-0.12345678912345678)', { exact: true }).waitFor();
    await audit();

    await x.fill('3');
    await coeffs.fill('0,1,2');
    await main.getByText('Degree: 1', { exact: true }).waitFor();
    await copy('Copy evaluation and derivative', "P(x) = x + 2\nP(3) = 5\nP'(x) = 1\nP'(3) = 1");
    await coeffs.fill('0,0,4');
    await main.getByText('Degree: 0', { exact: true }).waitFor();
    await coeffs.fill('0,0,0');
    await main.getByText('Degree: undefined (zero polynomial)', { exact: true }).waitFor();

    await x.fill('2');
    for (const input of ['1e308,0,0', '1e308,0', '5e307,-1e308,0']) {
      await coeffs.fill(input);
      await invalid(/numeric range/);
      for (const field of [coeffs, x]) assert.equal(await field.getAttribute('aria-describedby'), 'poly-error');
    }
    await audit();
    await coeffs.fill('1,,2');
    await invalid(/Missing coefficient/);
    assert.equal(await coeffs.getAttribute('aria-invalid'), 'true');
    await x.fill('3');
    await coeffs.fill('1,0,2');
    await main.getByText('Degree: 2', { exact: true }).waitFor();
    assert.equal(await alert.count(), 0);
    await copy('Copy evaluation and derivative', "P(x) = x^2 + 2\nP(3) = 11\nP'(x) = 2x\nP'(3) = 6");
    assert.deepEqual(errors, []);
    console.log(width, 'passed: search, operand, real clipboard, degree, range, recovery and axe');
    await page.close();
  }
} finally {
  await browser.close();
}
