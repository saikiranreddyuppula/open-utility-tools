// Test the browser API contracts. MODEL_FILE=/path/to/model.gguf also runs local inference.
// LIVE_MODEL=1 exercises the opt-in 105 MB network download instead.
import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';

const base = process.env.SITE_URL || 'http://127.0.0.1:4321';
const engine = process.env.BROWSER || 'chromium';
const browser = await { chromium, firefox, webkit }[engine].launch({
  executablePath: engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
});
const button = (p, name) => p.getByRole('button', { name, exact: true });
async function example(p) {
  await p.goto(base + '/tools/text-to-speech/');
  await p.locator('#script:enabled').waitFor();
  await button(p, 'Example').click();
  await p.locator('main summary').first().click();
  return p.locator('#script').inputValue();
}

async function small() {
  const p = await browser.newPage({ serviceWorkers: 'block' });
  const downloads = [];
  const issues = [];
  p.on('pageerror', (e) => issues.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 170));
  });
  p.on('request', (r) => {
    if (r.url().startsWith('https://huggingface.co/'))
      downloads.push([r.method(), r.headers().referer, new URL(r.url()).pathname]);
  });
  try {
    const input = await example(p);
    assert.deepEqual(downloads, []);
    if (process.env.MODEL_FILE) {
      await p.getByText('Use a model file from your device').click();
      const picker = p.locator('input[accept=".gguf"]');
      await picker.setInputFiles({
        name: 'wrong.gguf',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from('wrong'),
      });
      await p.getByText(/Choose the exact SmolLM2/).waitFor();
      await picker.setInputFiles(process.env.MODEL_FILE);
    } else await button(p, 'Download SmolLM2 and summarize').click();
    await p
      .getByText(/AI draft|could not shorten/)
      .or(p.locator('section [role=alert]'))
      .first()
      .waitFor({ timeout: 180000 });
    if (process.env.MODEL_FILE) assert.deepEqual(downloads, []);
    else {
      assert.equal(downloads.length, 1);
      assert.equal(downloads[0][0], 'GET');
      assert(!downloads[0][1]);
    }
    const output = await p.locator('#script').inputValue();
    assert(output.length < input.length && output.length > 0);
    assert.match(output, /library/i);
    console.log(engine, 'SmolLM2 CPU', output);
    await p.getByRole('combobox', { name: 'Voice' }).selectOption('slt');
    await button(p, 'Create audio').click();
    await button(p, 'Download WAV').waitFor();
    await button(p, 'Restore original').click();
    assert.equal(await p.locator('#script').inputValue(), input);
    assert.equal(await p.locator('audio').count(), 0);
    await p.locator('main summary').first().click();
    await button(p, 'Remove saved model').click();
    await button(p, 'Download SmolLM2 and summarize').waitFor();
    assert.deepEqual(issues, []);
  } catch (e) {
    console.error(
      await p
        .locator('main section')
        .first()
        .innerText()
        .catch(() => ''),
      issues,
    );
    throw e;
  } finally {
    await p.close();
  }
}

// Headless browsers usually have no OS voices or Gemini Nano. Exercise the contracts
// separately from real Flite and SmolLM2, including delayed and stale callbacks.
async function browserContracts() {
  const p = await browser.newPage({ serviceWorkers: 'block' });
  await p.addInitScript(() => {
    const remote = { name: 'Network', voiceURI: 'remote', lang: 'en-US', localService: false };
    const device = { name: 'Local', voiceURI: 'device', lang: 'en-US', localService: true };
    const speech = Object.assign(new EventTarget(), {
      voices: [remote],
      calls: [],
      getVoices() {
        return this.voices;
      },
      addVoice() {
        this.voices.push(device);
        this.dispatchEvent(new Event('voiceschanged'));
      },
      speak(u) {
        this.calls.push(u);
      },
      cancel() {
        this.cancels = (this.cancels || 0) + 1;
      },
    });
    Object.defineProperty(window, 'speechSynthesis', { value: speech });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(text) {
          this.text = text;
        }
      },
    });
    Object.defineProperty(window, 'Summarizer', {
      value: {
        availability: async () => 'available',
        create: async (options) => ({
          summarize: async (input) =>
            input.includes('Eastside') && options.format === 'plain-text'
              ? 'The library reopens on Saturday.'
              : '',
          destroy: () => {
            window.released = true;
          },
        }),
      },
    });
  });
  try {
    const original = await example(p);
    assert.equal(await p.locator('option[value^=local]').count(), 0);
    await p.evaluate(() => speechSynthesis.addVoice());
    assert.equal(await p.locator('option[value^=local]').count(), 1);
    await p.getByText('GPU acceleration and browser setup').click();
    await button(p, 'Check WebGPU').click();
    await p.getByText(/No hardware adapter detected|Try WebGPU first/).waitFor();
    await button(p, 'Read aloud').click();
    await button(p, 'Pause').click();
    await button(p, 'Resume').click();
    await p.evaluate(() => speechSynthesis.calls[0].onend());
    assert.equal(await p.evaluate(() => speechSynthesis.calls.length), 2);
    await p.evaluate(() => speechSynthesis.calls[1].onend());
    await p.getByText('Passage 2 of 4').waitFor();
    await button(p, '1.5×').click();
    assert(await p.getByText('Passage 2 of 4').isVisible());
    await button(p, 'Next passage').click();
    assert.equal(await p.evaluate(() => speechSynthesis.calls.at(-1).rate), 1.5);
    await button(p, 'Previous passage').click();
    await button(p, 'Stop').click();
    await button(p, 'Summarize with browser AI').click();
    await button(p, 'Restore original').waitFor();
    assert(await p.evaluate(() => window.released));
    await button(p, 'Read aloud').click();
    const calls = await p.evaluate(() => speechSynthesis.calls.map((c) => [c.text, c.voice.localService]));
    assert(calls.every((c) => c[1]));
    assert.equal(calls.at(-1)[0], 'The library reopens on Saturday.');
    await button(p, 'Restore original').click();
    assert.equal(await p.locator('#script').inputValue(), original);
    await button(p, 'Read aloud').click();
    await p.locator('#script').fill('A different note.');
    await p.evaluate(() => speechSynthesis.calls.at(-1).onend());
    assert.equal(await p.evaluate(() => speechSynthesis.calls.length), calls.length + 1);
    assert(await p.evaluate(() => speechSynthesis.cancels >= 4));
    console.log(engine, 'simulated voice lifecycle and built-in summary passed');
  } finally {
    await p.close();
  }
}

try {
  await browserContracts();
  if (process.env.MODEL_FILE || process.env.LIVE_MODEL === '1') await small();
} finally {
  await browser.close();
}
