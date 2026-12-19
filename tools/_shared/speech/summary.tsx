'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/tools/error-banner';
import {
  availability,
  chromeSummary,
  gpuAvailable,
  hasModel,
  modelUrl,
  removeModel,
  smallSummary,
} from '@/lib/speech/summary';
import { maxSummary } from '@/lib/speech/text';

export function Summary({ text, onDraft }: { text: string; onDraft: (value: string) => void }) {
  const [browser, setBrowser] = useState('unavailable');
  const [cached, setCached] = useState(false);
  const [gpu, setGpu] = useState<boolean>();
  const [useGPU, setUseGPU] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const job = useRef<AbortController | null>(null);

  useEffect(() => {
    void availability().then(setBrowser);
    void hasModel()
      .then(setCached)
      .catch(() => {});
  }, []);

  useEffect(() => {
    setError('');
    setProgress('');
    return () => {
      job.current?.abort();
      job.current = null;
    };
  }, [text]);

  function cancel() {
    job.current?.abort();
    job.current = null;
    setProgress('');
  }

  async function summarize(chrome: boolean, file?: File) {
    const controller = new AbortController();
    const { signal } = controller;
    job.current = controller;
    const report = (value: string) => {
      if (!signal.aborted) setProgress(value);
    };
    report('Preparing model…');
    setError('');
    try {
      const result = (
        await (chrome
          ? chromeSummary(text, signal, report)
          : smallSummary(text, signal, report, useGPU, file))
      ).trim();
      if (signal.aborted) return;
      if (!result || result.length >= text.trim().length) {
        setError(
          'The model could not shorten this passage. Try a different section or listen to the original.',
        );
      } else {
        onDraft(result);
      }
    } catch (e) {
      if (!signal.aborted) {
        const message = e instanceof Error && e.name === 'Error' ? e.message : '';
        setError(
          message ||
            'Summary unavailable. Try a shorter passage, check storage and connectivity or use the original.',
        );
      }
    } finally {
      if (job.current === controller) {
        job.current = null;
        setProgress('');
        void hasModel()
          .then(setCached)
          .catch(() => {});
      }
    }
  }

  const help =
    text.length > maxSummary
      ? 'Choose up to 3,000 characters to summarize.'
      : text.trim().length < 120
      ? 'Enter at least 120 characters for a summary.'
      : '';
  return (
    <details className="rounded-lg border bg-card p-4">
      <summary className="cursor-pointer font-medium">
        Listen to a short summary <span className="text-xs text-muted-foreground">· Optional AI</span>
      </summary>
      <div className="mt-3 grid gap-3 text-sm">
        <p>
          Turn 120–3,000 characters of English into an editable draft. Check the facts before listening. Your
          text stays on this device.
        </p>
        {help && <p className="text-muted-foreground">{help}</p>}
        {progress ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span role="status">{progress}</span>
            <Button variant="outline" className="h-11" onClick={cancel}>
              Cancel summary
            </Button>
          </div>
        ) : (
          <>
            {browser !== 'unavailable' ? (
              <>
                {browser !== 'available' && (
                  <p>
                    Your browser may download several GB for its built-in AI. Use an unmetered connection.
                  </p>
                )}
                <Button className="h-11 whitespace-normal" disabled={!!help} onClick={() => summarize(true)}>
                  {browser === 'available' ? 'Summarize with browser AI' : 'Load browser AI and summarize'}
                </Button>
              </>
            ) : (
              <p className="text-muted-foreground">
                Built-in browser AI is unavailable here. The small model can run on CPU.
              </p>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              SmolLM2 runs locally. First use downloads a 105 MB model from Hugging Face and a 10–17 MB
              runtime from this site. The host receives a download request, never your text. This browser may
              cache the model.
            </p>
            <Button
              className="min-h-11 whitespace-normal"
              variant="outline"
              disabled={!!help}
              onClick={() => summarize(false)}
            >
              {cached ? 'Summarize with saved SmolLM2' : 'Download SmolLM2 and summarize'}
            </Button>
            {!cached && (
              <details className="text-xs leading-relaxed">
                <summary className="cursor-pointer py-1 font-medium">
                  Use a model file from your device
                </summary>
                <p>
                  If the download fails, save{' '}
                  <a className="underline" href={modelUrl} rel="noreferrer" target="_blank">
                    SmolLM2 Q4_K_M
                  </a>{' '}
                  from Hugging Face and choose it below. The reader checks the file before use.
                </p>
                <label className="mt-2 grid min-w-0 gap-1">
                  Load GGUF and summarize
                  <input
                    className="min-h-10 w-full min-w-0 file:mr-1 file:rounded file:bg-muted file:p-2"
                    type="file"
                    accept=".gguf"
                    disabled={!!help}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void summarize(false, file);
                    }}
                  />
                </label>
              </details>
            )}
            {cached && (
              <Button
                variant="ghost"
                onClick={async () => {
                  try {
                    await removeModel();
                    setCached(false);
                  } catch {
                    setError('Could not clear the model cache.');
                  }
                }}
              >
                Remove saved model
              </Button>
            )}
          </>
        )}
        <details className="text-xs leading-relaxed">
          <summary className="cursor-pointer py-1 font-medium">GPU acceleration and browser setup</summary>
          <p className="my-2">
            A GPU can speed up SmolLM2. Speech works without it. Browser AI also depends on memory, storage
            and language support.
          </p>
          <Button
            variant="outline"
            className="h-10"
            disabled={!!progress}
            onClick={async () => {
              const ok = await gpuAvailable();
              setGpu(ok);
              setUseGPU(ok);
            }}
          >
            Check WebGPU
          </Button>
          <div role="status" className="my-2">
            {gpu === false && 'No hardware adapter detected. The CPU can still run the small model.'}
            {gpu && (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={useGPU}
                  disabled={!!progress}
                  onChange={(e) => setUseGPU(e.target.checked)}
                />
                Try WebGPU first, then CPU if it fails
              </label>
            )}
          </div>
          <ul className="list-disc space-y-1.5 pl-4 text-muted-foreground">
            <li>
              Chrome or Edge on desktop — open Settings, search for “graphics acceleration”, enable it when
              available and relaunch. Check WebGPU in chrome://gpu or edge://gpu.
            </li>
            <li>
              Firefox — in Settings → General → Performance, clear “Use recommended performance settings” and
              enable hardware acceleration if offered. Restart Firefox.
            </li>
            <li>
              Safari or mobile — update your browser and operating system. Some devices have no switch. Use
              CPU if WebGPU is unavailable.
            </li>
          </ul>
        </details>
        <ErrorBanner error={error} />
      </div>
    </details>
  );
}
