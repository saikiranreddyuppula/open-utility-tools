// Serve the static export. Each natural-voice run exercises the real 125 MB pack.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright-core';

const base = process.env.SITE_URL || 'http://127.0.0.1:4321';
const engine = process.env.BROWSER || 'chromium';
const browser = await { chromium, firefox, webkit }[engine].launch({
  executablePath: engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
});

async function exercise(pdf) {
  const slug = pdf ? 'pdf-to-speech' : 'text-to-speech';
  const p = await browser.newPage({ viewport: { width: pdf ? 1366 : 375, height: 820 } });
  const button = (name) => p.getByRole('button', { name, exact: true });
  const voice = p.getByRole('combobox', { name: 'Voice' });
  const field = p.locator('#script');
  const slider = p.getByRole('slider', { name: /Reading speed/ });
  const errors = [];
  const traffic = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (r.url().startsWith('http')) traffic.push([r.method(), r.url()]);
  });

  async function download(label, rate = 24000) {
    await button('Download WAV').or(p.locator('section [role=alert]')).first().waitFor({ timeout: 240000 });
    assert(
      await button('Download WAV').isVisible(),
      await p
        .locator('section [role=alert]')
        .allTextContents()
        .then((a) => a.join(' ')),
    );
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const pending = p.waitForEvent('download');
    await button('Download WAV').press('Enter');
    const file = await pending;
    if (process.env.SCREEN_DIR)
      await file.saveAs(process.env.SCREEN_DIR + '/' + engine + '-' + label + '.wav');
    const bytes = readFileSync(await file.path());
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WAVE');
    assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
    assert.equal(bytes.readUInt32LE(40), bytes.length - 44);
    assert.equal(bytes.readUInt32LE(24), rate);
    assert(bytes.length > 16044 && bytes.subarray(44).some((byte) => byte > 32));
    const duration = (bytes.length - 44) / (rate * 2);
    const played = await p.locator('audio').evaluate(async (el) => {
      await el.play();
      el.pause();
      return { speed: el.playbackRate, duration: el.duration };
    });
    assert.equal(played.speed, 1);
    assert(Math.abs(played.duration - duration) < 0.02);
    console.log(engine, label, bytes.length, 'bytes', duration, 'seconds');
    return duration;
  }

  try {
    await p.goto(base + '/tools/' + slug + '/');
    await p.locator('#script:enabled').waitFor();
    if (pdf) {
      await button('Example').press('Enter');
      await p.waitForFunction(() => document.querySelector('#script').value.includes('Eastside'));
      await p.getByLabel('From page').fill('2');
      await button('Extract pages').click();
      await p.waitForFunction(() => document.querySelector('#script').value.includes('Thursdays'));
      assert.doesNotMatch(await field.inputValue(), /Eastside/);
    } else await field.fill('The library opens on Saturday.');
    const options = p.locator('optgroup[label^=Natural] option');
    assert.equal(await options.count(), 8);
    await voice.selectOption(pdf ? 'bf_emma' : 'af_heart');
    await slider.press('ArrowRight');
    assert.equal(await slider.inputValue(), '1.05');
    await button(pdf ? '1.25×' : '1×').press('Enter');
    assert.equal(await slider.inputValue(), pdf ? '1.25' : '1');
    if (engine === 'chromium' && !pdf) {
      await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
      assert.deepEqual(
        await p.evaluate(async () =>
          (await window.axe.run('main section:has(#script)')).violations.map((v) => v.id),
        ),
        [],
      );
    }
    await button('Preview voice').press('Enter');
    await button('Stop preview').waitFor();
    await button('Preview voice').waitFor();
    assert(traffic.some(([, url]) => url.endsWith('.mp3')));
    assert(!traffic.some(([, url]) => url.includes('kokoro-v1/') || url.endsWith('.bin')));
    assert.deepEqual(await p.locator('section [role=alert]').allTextContents(), []);
    if (!pdf) {
      await button('Create audio').click();
      await button('Cancel').click();
      await field.fill('Hello 世界');
      await button('Create audio').click();
      assert.match(await p.locator('section [role=alert]').innerText(), /English/);
      await field.fill('The library opens on Saturday.');
    }
    await button('Create audio').press('Enter');
    const first = await download(pdf ? 'emma-page2-125' : 'heart-100');
    if (!pdf) {
      await button('1.5×').click();
      assert.equal(await button('Download WAV').count(), 0);
      assert.equal(await p.locator('audio').evaluate((a) => a.playbackRate), 1.5);
      const beforeUpdate = traffic.length;
      await button('Update WAV to 1.5×').press('Enter');
      const quick = await download('heart-150');
      assert(
        !traffic.slice(beforeUpdate).some(([, url]) => url.includes('kokoro-q8.part')),
        'downloaded weights twice',
      );
      assert(quick < first * 0.87 && quick > first * 0.5);
      await voice.selectOption('slt');
      assert.equal(await p.locator('audio').count(), 0);
      assert.equal(await slider.inputValue(), '1.5');
      await button('Create audio').click();
      const fast = await download('slt-150', 16000);
      await button('0.75×').click();
      await button('Update WAV to 0.75×').click();
      const slow = await download('slt-075', 16000);
      assert(slow > fast * 1.8 && slow < fast * 2.2);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(
      traffic.filter(
        ([method, url]) => !['GET', 'HEAD'].includes(method) || new URL(url).origin !== new URL(base).origin,
      ),
      [],
    );
    console.log(engine, slug, 'passed');
  } finally {
    await p.close();
  }
}
try {
  if (process.env.ONLY !== 'pdf') await exercise(false);
  if (process.env.ONLY !== 'text') await exercise(true);
} finally {
  await browser.close();
}
