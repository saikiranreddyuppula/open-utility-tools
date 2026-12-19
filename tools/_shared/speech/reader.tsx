'use client';

import { useEffect, useRef, useState } from 'react';
import { FileUp, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/tools/copy-button';
import { Panel, PanelHeader } from '@/components/tools/panel';
import { ErrorBanner } from '@/components/tools/error-banner';
import { readNotes, readPdf } from '@/lib/speech/document';
import { pageRange, sample, validateText } from '@/lib/speech/text';
import { Player } from './player';
import { Summary } from './summary';

type Pages = { file: File; count: number; from: string; to: string };

export function Reader({ name, pdf }: { name: string; pdf: boolean }) {
  const [ready, setReady] = useState(false);
  const [source, setSource] = useState('');
  const [draft, setDraft] = useState<string>();
  const [pages, setPages] = useState<Pages>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const job = useRef<AbortController | null>(null);
  const text = draft ?? source;
  const problem = text && validateText(text);
  const usable = problem || !ready || busy ? '' : text.trim();
  useEffect(() => {
    setReady(true);
    return () => job.current?.abort();
  }, []);

  function clear() {
    job.current?.abort();
    setSource('');
    setDraft(undefined);
    setPages(undefined);
    setStatus('');
    setError('');
    setBusy(false);
    setRevision((n) => n + 1);
  }

  async function load(file?: File, range?: Pages) {
    clear();
    if (range) setPages(range);
    const controller = new AbortController();
    job.current = controller;
    const { signal } = controller;
    setBusy(true);
    try {
      if (!pdf) {
        const value = file ? await readNotes(file) : sample;
        signal.throwIfAborted();
        setSource(value);
        setStatus(file ? file.name : 'Example · Try listening for the new library hours.');
      } else {
        if (!file) {
          const response = await fetch('/examples/library.pdf', { signal });
          if (!response.ok) throw Error('Could not load the example PDF.');
          file = new File([await response.blob()], 'Library example.pdf');
        }
        const selected = file;
        const result = await readPdf(file, signal, range, (count, first, last) => {
          setPages({ file: selected, count, from: String(first), to: String(last) });
        });
        signal.throwIfAborted();
        const { first, last, skipped } = result;
        setStatus(
          'Pages ' +
            first +
            '–' +
            last +
            (skipped.length && result.text ? ' · No text on pages ' + skipped.join(', ') : ''),
        );
        if (!result.text)
          throw Error(
            'No selectable text on these pages. Scans need OCR first. Try another page or a searchable PDF.',
          );
        setSource(result.text);
      }
    } catch (e) {
      if (signal.aborted) return;
      if (e instanceof Error && e.name === 'PasswordException')
        setError('This PDF is locked. Choose an unlocked copy.');
      else if (e instanceof Error && e.name === 'InvalidPDFException')
        setError('This PDF is damaged or incomplete. Choose another copy.');
      else if (e instanceof Error && e.name === 'Error') setError(e.message);
      else setError('Could not read this file. Try another copy or check your connection for the reader.');
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  function selectRange(next: Pages) {
    clear();
    setPages(next);
    try {
      pageRange(next.from, next.to, next.count);
      setStatus('Choose Extract pages to update the text.');
    } catch (e) {
      if (e instanceof Error) setError(e.message);
    }
  }
  function change(value: string) {
    setError('');
    setRevision((n) => n + 1);
    if (draft === undefined) setSource(value);
    else setDraft(value);
  }
  return (
    <section
      aria-label={name}
      className="grid min-w-0 items-start gap-4 text-sm lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
    >
      <Panel className="min-w-0">
        <PanelHeader title={pdf ? 'Document' : 'Text'} className="h-auto min-h-12 flex-wrap">
          <Button variant="ghost" className="h-11" disabled={!ready} onClick={() => load()}>
            <RotateCcw /> Example
          </Button>
          <Button variant="ghost" className="h-11" disabled={!ready} onClick={clear}>
            Clear
          </Button>
        </PanelHeader>
        <div className="grid min-w-0 grid-cols-1 gap-3 p-4">
          <label className="relative flex min-h-12 flex-wrap items-center gap-2 rounded-lg border border-dashed border-primary/50 bg-primary/5 px-3 py-2 focus-within:ring-2 focus-within:ring-ring">
            <FileUp className="size-4 text-primary" />
            <span className="font-medium">{pdf ? 'Choose PDF' : 'Open text file'}</span>
            <span className="text-xs text-muted-foreground">
              {pdf ? 'Selectable text · Up to 20 MiB' : 'UTF-8 · Up to 300 KB'}
            </span>
            <input
              type="file"
              disabled={!ready}
              accept={pdf ? '.pdf,application/pdf' : '.txt,text/plain'}
              className="absolute inset-0 w-full cursor-pointer opacity-0"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void load(file);
              }}
            />
          </label>
          {pages && (
            <>
              <p className="wrap-anywhere">
                <bdi>{pages.file.name}</bdi> · {pages.count} pages
              </p>
              <div className="flex flex-wrap items-end gap-2">
                {(['from', 'to'] as const).map((key) => (
                  <label key={key} className="grid gap-1 text-xs">
                    {key === 'from' ? 'From page' : 'To page'}
                    <input
                      type="number"
                      min={1}
                      max={pages.count}
                      value={pages[key]}
                      disabled={busy}
                      className="h-11 w-20 rounded-md border bg-background px-2 text-base"
                      onChange={(e) => selectRange({ ...pages, [key]: e.target.value })}
                    />
                  </label>
                ))}
                <Button
                  variant="outline"
                  className="h-11"
                  disabled={busy}
                  onClick={() => load(pages.file, pages)}
                >
                  Extract pages
                </Button>
              </div>
            </>
          )}
          <p role="status" className="wrap-anywhere text-xs leading-relaxed text-muted-foreground">
            {busy
              ? 'Reading locally…'
              : status ||
                (pdf
                  ? 'Start with the first three pages, then choose up to 30 at a time. Scans need OCR.'
                  : 'Paste text below or try the example. No upload.')}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="font-medium" htmlFor="script">
              {draft !== undefined ? 'AI draft · Check before listening' : 'Text to read'}
            </label>
            <CopyButton value={text} disabled={!usable} label="Copy text" className="h-10" />
          </div>
          <textarea
            id="script"
            className="min-h-40 w-full sm:min-h-56 resize-y rounded-md border bg-background p-3 text-base leading-relaxed focus-visible:ring-2 focus-visible:ring-ring"
            disabled={!ready || busy}
            value={text}
            onChange={(e) => change(e.target.value)}
            placeholder={
              pdf ? 'Extracted text will appear here for review.' : 'Paste or type what you want to hear…'
            }
          />
          <ErrorBanner error={problem || error} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span data-result className="text-xs tabular-nums text-muted-foreground">
              {text.length.toLocaleString('en-US')} / 75,000 characters
            </span>
            {draft !== undefined && (
              <Button
                className="h-10"
                variant="outline"
                onClick={() => {
                  setDraft(undefined);
                  setRevision((n) => n + 1);
                }}
              >
                Restore original
              </Button>
            )}
          </div>
          {pages && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Check reading order, especially with columns. Changing pages replaces your edits.
            </p>
          )}
        </div>
      </Panel>
      <div className="grid min-w-0 grid-cols-1 gap-4">
        <Player text={usable} revision={revision} />
        {draft === undefined && (
          <Summary
            text={usable}
            onDraft={(value) => {
              setDraft(value);
              setRevision((n) => n + 1);
            }}
          />
        )}
      </div>
    </section>
  );
}
