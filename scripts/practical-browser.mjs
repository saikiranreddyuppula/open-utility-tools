import { chromium } from 'playwright-core';
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const base = process.env.SITE_URL || 'http://127.0.0.1:4321';
const catalog = JSON.parse(readFileSync('out/catalog.json', 'utf8'));
const tools = catalog.tools.filter(t => t.websiteOnly);
assert.equal(tools.length, 57);
for (const t of catalog.tools) assert.ok(existsSync('out/tools/' + t.slug + '/index.html'), t.slug);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const width of [375, 1366]) {
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(15000);
    const issues = [];
    page.on('pageerror', (e) => issues.push(page.url() + ' ' + e.message));
    await page.goto(base + '/');
    await page
      .getByText(catalog.toolCount.toLocaleString('en-US') + ' free utilities', { exact: false })
      .first()
      .waitFor();
    const input = page.getByRole('textbox', { name: 'Search tools', exact: true }).last();
    await input.fill('Recipe Scaler');
    await page.locator('main a[href="/tools/recipe-scaler/"]').first().click();
    await page.locator('[data-result]').waitFor();
    await page.getByLabel('Wanted servings').fill('8');
    assert.match(await page.locator('[data-result]').innerText(), /3 cups flour/);
    await page.getByLabel('Wanted servings').fill('0');
    await page.locator('section [role=alert]').waitFor();
    await page.getByRole('button', { name: 'Example', exact: true }).click();
    await page.locator('[data-result]').waitFor();
    for (const t of tools) {
      const response = await page.goto(base + '/tools/' + t.slug + '/', {
        waitUntil: 'domcontentloaded',
      });
      assert.equal(response.status(), 200, t.slug);
      const panel = page.getByRole('region', { name: t.name, exact: true });
      const result = panel.locator('[data-result]');
      await panel.waitFor();
      if (await panel.locator('input[type=file]').count()) await panel.getByRole('button', { name: 'Example' }).click();
      await result.waitFor();
      assert.ok((await result.innerText()).length, t.slug);
      assert.equal(
        await panel
          .locator('input,select,textarea')
          .evaluateAll((els) => els.every((el) => el.labels?.length > 0)),
        true,
        t.slug,
      );
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (overflow) issues.push(t.slug + ' horizontal overflow');
      if (t.slug === 'pqc-signature-check') {
        await panel.getByText('SLH sample').click();
        assert.match(await result.innerText(), /Valid signature\nSLH/);
        await panel.getByLabel('Message (hex)').fill('00');
        assert.match(await result.innerText(), /Invalid signature/);
      }
      if (t.slug === 'pqc-standards-lab') {
        await panel.getByLabel('Input', { exact: true }).selectOption('Change one byte');
        assert.match(await result.innerText(), /mismatch/);
      }
      if (
        process.env.SCREEN_DIR &&
        ['recipe-scaler', 'pqc-signature-check', 'csv-lookup-join', 'pqc-standards-lab'].includes(
          t.slug,
        )
      )
        await page.screenshot({ path: process.env.SCREEN_DIR + '/' + t.slug + width + '.png' });
    }
    console.log(width, tools.length, 'tools', issues);
    assert.deepEqual(issues, []);
    await page.close();
  }
} finally {
  await browser.close();
}
