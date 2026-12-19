import { assets, maxText, pageRange, validateText } from './text';

export async function readNotes(file: File) {
  if (file.size > 300_000) throw Error('Choose a UTF-8 text file under 300 KB.');
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw Error('Choose a UTF-8 text file. Use Text File to UTF-8 to convert other encodings.');
  }
  const error = validateText(text);
  if (error) throw Error(error);
  return text;
}

export async function readPdf(
  file: File,
  signal: AbortSignal,
  range?: { from: string; to: string },
  onOpen?: (count: number, first: number, last: number) => void,
) {
  if (file.size > 20 * 1024 * 1024) throw Error('Choose a PDF up to 20 MiB or split it first.');
  if (!(await file.slice(0, 1024).text()).includes('%PDF-')) throw Error('Choose a valid PDF file.');
  const src = assets + '/pdf.mjs';
  const pdf: typeof import('pdfjs-dist') = await import(
    /* webpackIgnore: true */ /* turbopackIgnore: true */ src
  );
  pdf.GlobalWorkerOptions.workerSrc = assets + '/pdf.worker.mjs';
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  const task = pdf.getDocument({
    data,
    disableFontFace: true,
    useSystemFonts: false,
    enableXfa: false,
    useWasm: false,
    cMapUrl: location.origin + assets + '/cmaps/',
    cMapPacked: true,
    verbosity: 0,
  });
  const dispose = () => {
    void task.destroy().catch(() => {});
  };
  signal.addEventListener('abort', dispose, { once: true });
  try {
    const doc = await task.promise;
    const count = doc.numPages;
    const { first, last } = range
      ? pageRange(range.from, range.to, count)
      : { first: 1, last: Math.min(3, count) };
    signal.throwIfAborted();
    onOpen?.(count, first, last);
    const skipped: number[] = [];
    const pages: string[] = [];
    let total = 0;
    for (let n = first; n <= last; n++) {
      signal.throwIfAborted();
      const page = await doc.getPage(n);
      const { items } = await page.getTextContent();
      const text = items
        .map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : '') : ''))
        .join('')
        .trim();
      page.cleanup();
      total += text.length + (pages.length ? 2 : 0);
      if (total > maxText) throw Error('Select fewer pages. The text exceeds 75,000 characters.');
      if (text) pages.push(text);
      else skipped.push(n);
    }
    return { text: pages.join('\n\n'), count, first, last, skipped };
  } finally {
    signal.removeEventListener('abort', dispose);
    if (!signal.aborted) dispose();
  }
}
