'use client';

import Link from 'next/link';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { Panel, PanelHeader, OptionsBar, Field } from '@/components/tools/panel';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { ErrorBanner } from '@/components/tools/error-banner';

type Mode = 'threshold' | 'dither';

export default function ThresholdBwTool() {
  const [src, setSrc] = useState<string | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('threshold');
  const [threshold, setThreshold] = useState(128);
  const [invert, setInvert] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const inputUrl = useRef<string | null>(null);
  const outputUrl = useRef<string | null>(null);
  const generation = useRef(0);

  useEffect(() => () => {
    generation.current++;
    if (inputUrl.current) URL.revokeObjectURL(inputUrl.current);
    if (outputUrl.current) URL.revokeObjectURL(outputUrl.current);
  }, []);

  const process = useCallback(
    (url: string, m: Mode, t: number, inv: boolean) => {
      const run = ++generation.current;
      if (outputUrl.current) URL.revokeObjectURL(outputUrl.current);
      outputUrl.current = null;
      setOutUrl(null);
      setError(null);
      setBusy(true);

      const fail = (message: string) => {
        if (run !== generation.current) return;
        setError(message);
        setBusy(false);
      };

      const img = new globalThis.Image();
      img.onload = () => {
        if (run !== generation.current) return;
        try {
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          if (!w || !h) {
            fail('The image has no usable dimensions.');
            return;
          }
          if (w * h > 16_000_000) {
            fail('Image is too large (over 16 megapixels).');
            return;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            fail('Canvas not supported for this image.');
            return;
          }
          // Interpret transparency as white paper before either monochrome algorithm.
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const imageData = ctx.getImageData(0, 0, w, h);
          const data = imageData.data;

          // Luminance buffer (0-255).
          const lum = new Float32Array(w * h);
          for (let i = 0; i < w * h; i++) {
            const r = data[i * 4] ?? 0;
            const g = data[i * 4 + 1] ?? 0;
            const b = data[i * 4 + 2] ?? 0;
            lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
          }

          const setPixel = (i: number, white: boolean) => {
            const on = inv ? !white : white;
            const v = on ? 255 : 0;
            data[i * 4] = v;
            data[i * 4 + 1] = v;
            data[i * 4 + 2] = v;
            data[i * 4 + 3] = 255;
          };

          if (m === 'threshold') {
            for (let i = 0; i < w * h; i++) {
              setPixel(i, (lum[i] ?? 0) >= t);
            }
          } else {
            // Floyd–Steinberg error diffusion.
            for (let y = 0; y < h; y++) {
              for (let x = 0; x < w; x++) {
                const i = y * w + x;
                const old = lum[i] ?? 0;
                const white = old >= 128;
                const newVal = white ? 255 : 0;
                const err = old - newVal;
                setPixel(i, white);
                if (x + 1 < w) lum[i + 1] = (lum[i + 1] ?? 0) + (err * 7) / 16;
                if (y + 1 < h) {
                  if (x > 0) lum[i + w - 1] = (lum[i + w - 1] ?? 0) + (err * 3) / 16;
                  lum[i + w] = (lum[i + w] ?? 0) + (err * 5) / 16;
                  if (x + 1 < w) lum[i + w + 1] = (lum[i + w + 1] ?? 0) + (err * 1) / 16;
                }
              }
            }
          }

          ctx.putImageData(imageData, 0, 0);
          canvas.toBlob(
            (blob) => {
              if (run !== generation.current) return;
              if (!blob) {
                fail('Could not encode image.');
                return;
              }
              const resultUrl = URL.createObjectURL(blob);
              outputUrl.current = resultUrl;
              setOutUrl(resultUrl);
              setBusy(false);
            },
            'image/png'
          );
        } catch {
          fail('Could not process this image. Try a smaller JPG or PNG.');
        }
      };
      img.onerror = () => fail('Could not load image. Try a JPG or PNG.');
      img.src = url;
    },
    []
  );

  const onFile = useCallback(
    (file: File) => {
      if (inputUrl.current) URL.revokeObjectURL(inputUrl.current);
      const url = URL.createObjectURL(file);
      inputUrl.current = url;
      setSrc(url);
      process(url, mode, threshold, invert);
    },
    [process, mode, threshold, invert]
  );

  return (
    <div className="space-y-4">
      <Panel>
        <OptionsBar>
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="size-3.5" /> Upload image
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFile(f);
              e.target.value = '';
            }}
          />
          <Field htmlFor="threshold-mode" label="Mode">
            <select id="threshold-mode" className="h-9 rounded-md border bg-background px-2 text-sm"
              value={mode}
              onChange={(event) => {
                const m = event.target.value as Mode;
                setMode(m);
                if (src) process(src, m, threshold, invert);
              }}
            >
              <option value="threshold">Threshold</option>
              <option value="dither">Floyd–Steinberg</option>
            </select>
          </Field>
          {mode === 'threshold' && (
            <Field label={`Threshold: ${threshold}`} className="min-w-[200px]">
              <Slider
                aria-label="Threshold"
                value={[threshold]}
                min={0}
                max={255}
                step={1}
                onValueChange={(v) => {
                  const t = v[0] ?? 128;
                  setThreshold(t);
                  if (src) process(src, mode, t, invert);
                }}
              />
            </Field>
          )}
          <Field label="Invert">
            <label className="flex h-8 items-center gap-1 text-xs">
              <input
                type="checkbox"
                checked={invert}
                onChange={(e) => {
                  setInvert(e.target.checked);
                  if (src) process(src, mode, threshold, e.target.checked);
                }}
              />
              Swap black/white
            </label>
          </Field>
        </OptionsBar>
      </Panel>

      <ErrorBanner error={error} />

      <p role="status" className="px-1 text-xs text-muted-foreground">
        {busy ? 'Building black and white preview…' : outUrl ? 'Black and white preview ready.' : ''}
      </p>

      <details className="rounded-md border p-3 text-sm">
        <summary className="cursor-pointer font-medium">Clean up a document photo and save it as a PDF</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
          <li>Photograph one page at a time in even light, straight above the page. Choose Upload image and pick that photo (a JPG or PNG works well).</li>
          <li>Choose Threshold. Start at 128 and adjust until the paper is white and the smallest text is still readable. Transparent areas are treated as white before processing.</li>
          <li>Choose Download PNG. Open <Link className="underline" href="/tools/image-to-pdf/" prefetch={false}>Image to PDF</Link>, select the saved PNG, and choose Create PDF. Choose PNG (lossless) there to keep the black and white pixels sharp.</li>
        </ol>
        <p className="mt-2 text-muted-foreground">Both tools process files in your browser. The PNG is not sent between pages; select it yourself in Image to PDF. The PDF contains images, not searchable text.</p>
      </details>

      {outUrl && (
        <Panel>
          <PanelHeader title="Result" />
          <div className="flex flex-col items-center gap-3 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={outUrl} alt="black and white result" className="max-h-[460px] max-w-full object-contain rounded border" />
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild size="sm"><a href={outUrl} download="bw-threshold.png">Download PNG</a></Button>
              <Button asChild size="sm" variant="secondary"><Link href="/tools/image-to-pdf/" prefetch={false}>Next: Image to PDF</Link></Button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
