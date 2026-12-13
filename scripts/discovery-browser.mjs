import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createRequire } from 'node:module';
const browser = await chromium.launch();
const origin = process.env.SITE_URL || 'http://127.0.0.1:4321';
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const failures = new Map();
try {
  for (const width of [375, 1366]) {
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const visit = async (slug) => {
      const response = await page.goto(origin + (slug ? '/tools/' + slug + '/' : '/'));
      assert.equal(response.status(), 200);
      await page.locator('main').waitFor();
      await page.waitForFunction(() => !document.querySelector('main .animate-spin'));
    };
    const audit = async (slug) => {
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
        slug,
      );
      if (process.env.SKIP_AXE) return;
      await page.addScriptTag({ path: axe });
      const violations = await page.evaluate(async () => {
        const report = await window.axe.run({
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        });
        return report.violations.map((v) => [v.id, v.nodes.length, v.nodes[0].target.join(' ')]);
      });
      console.log(slug || 'home', violations);
      for (const [rule, n] of violations) failures.set(rule, (failures.get(rule) || 0) + n);
    };
    const change = async (loc, value) => {
      await loc.fill(value);
      assert.equal(await loc.evaluate((el) => el === document.activeElement), true);
    };
    const tab = async (loc) => {
      await page.keyboard.press('Tab');
      assert.equal(
        await loc.evaluate((el) => el === document.activeElement && el.matches(':focus-visible')),
        true,
      );
    };
    await visit('');
    const search = page.getByRole('textbox', { name: 'Search tools', exact: true }).last();
    await search.fill('horner calculator');
    const horner = page.locator('main a[href^="/tools/"]').first();
    await horner.waitFor();
    assert.equal(await horner.getAttribute('href'), '/tools/polynomial-evaluator/');
    await tab(horner);
    await page.keyboard.press('Enter');
    await page.waitForURL('**/tools/polynomial-evaluator/');
    const coeff = page.getByLabel(/^Coefficients/i);
    await change(coeff, '1,,2');
    await page.getByRole('alert').filter({ hasText: 'Missing coefficient' }).waitFor();
    await change(coeff, '2,0,-1');
    const x = page.getByLabel('x', { exact: true });
    await tab(x);
    await change(x, '3');
    await page.getByText('17', { exact: true }).waitFor();
    await audit('polynomial-evaluator');
    await visit('');
    await search.fill('pdf to text');
    await page.getByText(/No tools match/).waitFor();
    await search.fill('');
    await page.getByText('Browse by category', { exact: true }).waitFor();
    await audit('');
    await visit('roman-numerals');
    const integer = page.getByLabel('Integer', { exact: true }),
      roman = page.getByLabel('Roman', { exact: true });
    await change(integer, '1994');
    assert.equal(await roman.inputValue(), 'MCMXCIV');
    await change(roman, 'IIII');
    assert.equal(await integer.inputValue(), '');
    await page.getByText('Not a canonical Roman numeral.').waitFor();
    await change(integer, '4000');
    assert.equal(await roman.inputValue(), '');
    await change(roman, 'IX');
    assert.equal(await integer.inputValue(), '9');
    await audit('roman-numerals');
    await visit('number-lines');
    const start = page.getByLabel('Start', { exact: true });
    await change(start, '2');
    await tab(page.getByLabel('Step', { exact: true }));
    await change(page.getByLabel('Text', { exact: true }), 'a\n\nb');
    const skip = page.getByRole('switch', { name: 'Skip blank lines' });
    await skip.focus();
    await page.keyboard.press('Space');
    const output = page.getByLabel('Numbered', { exact: true });
    await page.waitForFunction(
      () => document.querySelector('textarea[readonly]')?.value === '2. a\n\n3. b',
    );
    await change(start, '');
    await page.getByText('Start and step must be whole numbers.').waitFor();
    assert.equal(await output.inputValue(), '');
    await change(start, '1');
    await audit('number-lines');
    await visit('asyncapi-validator-preview');
    const input = page.getByLabel('Input', { exact: true });
    await change(input, '{"asyncapi":');
    await page.locator('#developer-error').waitFor();
    await tab(page.getByRole('button', { name: 'Reset', exact: true }));
    await page.keyboard.press('Enter');
    await page.waitForFunction(() =>
      document.querySelector('textarea[readonly]')?.value.includes('publishUser'),
    );
    await audit('asyncapi-validator-preview');
    for (const slug of ['hue-rotate-calculator', 'image-threshold-bw', 'crypto-sha3-keccak-hash']) {
      await visit(slug);
      await page.locator('main input').first().waitFor({ state: 'attached' });
      await audit(slug);
    }
    await visit('');
    await page.getByRole('link', { name: 'Try MCP', exact: true }).click();
    await page.waitForURL('**/developers/#mcp');
    const mcp = page.locator('#mcp');
    await mcp.getByRole('button', { name: 'Copy URL' }).waitFor();
    assert.match(await mcp.innerText(), /https:\/\/www\.openutilitytools\.com\/mcp/);
    // This suite also runs against the static export, without the Cloudflare Worker.
    await page.route('**/mcp', async (route) => {
      const request = route.request();
      const { id, method, params } = request.postDataJSON();
      assert.equal(request.method(), 'POST');
      assert.equal(method, 'tools/call');
      assert.equal(params.name, 'search_tools');
      assert.deepEqual(params.arguments, { query: 'merge pdf' });
      const text = JSON.stringify([{ name: 'Merge PDF', slug: 'merge-pdf' }]);
      await route.fulfill({ json: { jsonrpc: '2.0', id, result: { resultType: 'complete', content: [{ type: 'text', text }] } } });
    }, { times: 1 });
    await mcp.getByRole('button', { name: 'Run example' }).click();
    await mcp.getByRole('link', { name: 'Merge PDF' }).click();
    await page.waitForURL('**/tools/merge-pdf/');
    await visit('');
    await page.getByRole('link', { name: 'Install a library', exact: true }).click();
    await page.waitForURL('**/developers/#install');
    await page.locator('#install').getByText(/npm install @open-utility-tools/).waitFor();
    await page.getByRole('heading', { name: 'Local agents' }).waitFor();
    await audit('developers');
    const libraries = page.locator('#libraries');
    assert.match(await libraries.innerText(), /Node\.js 20\+ on PATH/);
    await libraries.getByRole('tab', { name: 'Python' }).focus();
    await page.keyboard.press('ArrowRight');
    const rust = libraries.getByRole('tabpanel', { name: 'Rust' });
    await rust.waitFor();
    assert.match(await rust.innerText(), /GitHub source only/);
    assert.match(await rust.innerText(), /crates\.io is paused/);
    assert.match(await rust.innerText(), /cargo add --git .* --rev [a-f0-9]{40} open-utility-tools/);
    await audit('Rust source');
    await page.keyboard.press('ArrowRight');
    const java = libraries.getByRole('tabpanel', { name: 'Java' });
    await java.waitFor();
    const javaText = await java.innerText();
    assert.match(javaText, /Java 17\+ and Maven/);
    assert.match(javaText, /<groupId>io\.github\.saikiranreddyuppula<\/groupId>/);
    assert.match(javaText, /<artifactId>open-utility-tools<\/artifactId>/);
    assert.match(javaText, /<version>0\.3\.0<\/version>/);
    assert.equal(await java.getByRole('link', { name: 'Maven Central' }).getAttribute('href'),
      'https://central.sonatype.com/artifact/io.github.saikiranreddyuppula/open-utility-tools/0.3.0');
    await audit('Java from Central');
    for (const slug of ['roman-numerals', 'asyncapi-validator-preview', 'add-business-days']) {
      await visit(slug);
      const toggle = page.getByRole('button', { name: 'Show developer usage' });
      await toggle.focus();
      await page.keyboard.press('Enter');
      const panel = page.locator('#developer-usage-panel');
      await panel.getByText(/npm install @open-utility-tools/).first().waitFor();
      // Radix keeps the fading tooltip mounted briefly after keyboard activation.
      await page.locator('[data-slot="tooltip-content"][data-state="closed"]').waitFor({ state: 'detached' });
      await page.evaluate(() => Promise.all(document.getAnimations()
        .filter(a => a.effect?.target?.matches('[data-slot="tooltip-content"]'))
        .map(a => a.finished.catch(() => {}))));
      await audit(slug + ' usage');
      await page.keyboard.press('Enter');
      await panel.waitFor({ state: 'detached' });
    }
    assert.deepEqual(errors, []);
    console.log(width, 'passed');
    await page.close();
  }
  console.log('axe rule counts', Object.fromEntries(failures));
  assert.equal(failures.size, 0);
} finally {
  await browser.close();
}
