# Listening to text and PDFs in a browser

## What to try

1. Open **Text to Speech** under Text and choose **Example**. With a local voice installed, press **Read aloud**. Pause, move to the next passage and resume. The library in the example reopens on Saturday.
2. Open **PDF to Speech** under PDF. **Example** loads a [two-page searchable PDF](../public/examples/library.pdf). Set both page numbers to 2 and choose **Extract pages**. The first line should mention the reading club. Edit the text if the page layout makes the reading order confusing.
3. Choose either US English WAV voice. **Create audio** loads a voice pack on first use. Press play to review it, then **Download WAV**. The device's own voices support playback. The two export voices are separate and sound more mechanical.
4. To hear a shorter version, open **Listen to a short summary**. Choose a supported browser model or the optional small model. Review the editable draft before listening or creating audio. **Restore original** brings back the full passage. AI can omit, distort or invent details.

## What the evidence supports

The published [catalog](https://www.openutilitytools.com/catalog.json) and main at `1adb57d` had 1,042 tools. The [reading-time estimator](https://www.openutilitytools.com/tools/reading-time-estimator/) estimates duration and [subtitle sync](https://www.openutilitytools.com/tools/subtitle-sync/) adjusts timestamps. Neither plays speech. The open PDF work did not provide a reader. The following sources document capabilities and limitations. They do not establish demand or completion rates for this site.

| Evidence | Product decision |
| --- | --- |
| [Web Speech synthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) queues utterances. [localService](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService) distinguishes local and remote voices. The list can change after page load. | Offer only voices the browser identifies as local. Set the voice explicitly on every passage. Never automatically switch to a remote voice. The browser and OS supply that classification. |
| [Mozilla PDF.js](https://mozilla.github.io/pdf.js/examples/) supports browser-side PDF processing. Its page API exposes text items. A scan can contain only pixels and multi-column text may appear out of order. | Extract text in a PDF worker, show page ranges and skipped pages, allow edits and copying. Explain when OCR is needed. No scanned-document upload or password handling. |
| [CMU Flite](https://github.com/festvox/flite) and the [WASI build](https://github.com/echogarden-project/flite-wasi) synthesize speech from text. A browser voice does not provide a portable WAV export API. | Offer local playback and WAV files even on machines with zero OS voices. Load the 21.5 MB engine from this site on demand. A dedicated worker processes in-memory files with no microphone or disk access. |
| [Chrome Summarizer](https://developer.chrome.com/docs/ai/summarizer-api) produces text and may need a large browser-managed download. Availability varies with platform, language and device resources. | Feature-detect it and wait for a user action. Keep listening independent of AI. Check short English drafts before using them as narration. |
| [SmolLM2](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) has a [quantized GGUF](https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/tree/09816acd5d99df7be770d85ea30822623dab342c). [wllama](https://github.com/ngxson/wllama) supports in-browser inference with WebAssembly and optional WebGPU. | Offer a 105,454,432-byte model with a 10–17 MB runtime. Support CPU by default and an optional GPU check. A test with the library example showed this small model can repeat the source. Reject empty, unfinished or longer drafts. |
| [Chrome WebGPU troubleshooting](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips) and [Firefox performance settings](https://support.mozilla.org/en-US/kb/performance-settings) explain hardware acceleration. [Adapter requests](https://developer.mozilla.org/en-US/docs/Web/API/GPU/requestAdapter) can return null. | Check only on request. Show settings instructions and retry on CPU if GPU inference fails. A missing adapter has several possible causes. Never change browser settings. |
| [Speech recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally) may use a network service by default. | Defer microphone dictation until a local-only engine and language packs can be tested. Possible follow-ups include recording transcription, subtitle timing from audio and pronunciation practice. |

## Boundaries and costs

- Input supports 75,000 characters, UTF-8 TXT files up to 300 KB and PDFs up to 20 MiB. PDF import starts with up to three pages. Select up to 30 at once. WAV generation accepts 6,000 characters of English. Summary drafts accept 120–3,000 English characters within the model context.
- Files, extracted text, prompts, generated audio and summaries stay in the tab. Ordinary reading needs no model download from a third party. For the optional SmolLM2 download the browser contacts Hugging Face and its delivery network with a fixed public URL, omitted credentials and no referrer. The host can see network metadata such as IP address. A file picker also accepts the exact model from disk. Both paths check size and SHA-256. Only the weights go into the optional model cache. **Remove saved model** clears that cache. Browser AI has its own storage policy.
- The static build copies the pinned runtime files and license notices from installed packages to `public/speech/v1`. Keep the asset version in `lib/speech/text.ts` in sync with changes to cached binaries or worker code. No model weights are in Git or needed during build. Reloading offline depends on the browser retaining assets it has already used.
- Limits are initial engineering choices. Slow devices, voice quality, language coverage, accuracy, memory pressure and actual user task completion require further evaluation. Playback tests measure functionality, not comprehension.

## Reproduce

Run `bun install --frozen-lockfile`, `bun run typecheck`, `bun test scripts/*.test.ts` and `bun run build`. Serve `out/` on localhost port 4321 or set `SITE_URL`. Set `CHROMIUM_PATH` for a system Chromium or use Playwright's binaries.

- `node scripts/speech-browser.mjs` tests two viewport widths, real PDF parsing, both WAV voices, playback, saved PCM data, bad inputs and network destinations. Set `BROWSER=firefox` or `BROWSER=webkit` for those engines. Chromium also checks the clipboard and runs axe on the tool region.
- `node scripts/speech-ai-browser.mjs` uses controlled substitutes for voices and the built-in summarizer, including a remote voice that must never be selected. Set `LIVE_MODEL=1` for a real model download and CPU inference, or `MODEL_FILE=/path/to/SmolLM2-135M-Instruct-Q4_K_M.gguf` to test the file path. The opt-in tests generate speech from the draft, restore the original and remove cached weights.
