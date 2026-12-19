'use client';

import { useEffect, useRef, useState } from 'react';
import { FileUp, RotateCcw } from 'lucide-react';
import { Panel, PanelHeader } from '@/components/tools/panel';
import { CopyButton } from '@/components/tools/copy-button';
import { DownloadButton } from '@/components/tools/download-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatBytes } from '@/lib/download';
import { prepare, type Result, type Task } from '@/lib/data/file-tasks';

export function FileTask({ name, task }: { name: string; task: Task }) {
  const defaults = () => Object.fromEntries(Object.entries(task.fields).map(([k, f]) => [k, f.example]));
  const picker = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState(defaults);
  const [result, setResult] = useState<Result | string>();
  const [headers, setHeaders] = useState<string[]>();
  const [example, setExample] = useState(false);
  // The static export can paint the form before React attaches its file handlers.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  function load(next: File[], sample = false) {
    if (picker.current) picker.current.value = '';
    setResult(undefined);
    setExample(sample);
    setHeaders(undefined);
    setFiles(next);
    if (task.fields.column) setOptions((prev) => ({ ...prev, column: '' }));
    if (sample || !next.length) setOptions(defaults());
  }

  useEffect(() => {
    if (!files.length) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const output = await prepare(task, files, options, (names) => {
          if (active) setHeaders(names);
        });
        if (active) setResult(output);
      } catch (e) {
        if (active) setResult(e instanceof Error ? e.message : 'Unable to read these files.');
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [files, options, task]);

  const multiple = task.max > 1;
  const output = typeof result === 'object' ? result : undefined;
  const ext = output?.filename.split('.').pop();
  const mime = ext === 'zip' ? 'application/zip' : ext === 'csv' ? 'text/csv' : 'text/plain';
  const limit = multiple ? `${task.min}–${task.max} files` : '1 file';
  return (
    <section aria-label={name} className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
      <Panel className="min-w-0">
        <PanelHeader title="Input" className="h-auto min-h-12 flex-wrap py-1">
          <Button variant="ghost" className="h-10" disabled={!ready} onClick={() => load(task.sample(), true)}>
            <RotateCcw /> Example
          </Button>
          <Button variant="ghost" className="h-10" onClick={() => load([])} disabled={!files.length}>
            Clear
          </Button>
        </PanelHeader>
        <div className="grid min-w-0 gap-4 p-4 text-sm">
          <div>
            <label className="relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-primary/50 bg-primary/5 p-3 text-center hover:bg-primary/10 focus-within:ring-2 focus-within:ring-ring">
              <span className="flex items-center gap-2 font-medium">
                <FileUp className="size-4" /> {multiple ? 'Choose files' : 'Choose file'}
              </span>
              <span id="file-limit" className="text-xs text-muted-foreground">
                {limit} · {task.mib} MiB total · On this device
              </span>
              <input
                type="file"
                disabled={!ready}
                ref={picker}
                aria-label={multiple ? 'Choose files' : 'Choose file'}
                aria-describedby="file-limit"
                className="absolute inset-0 w-full cursor-pointer opacity-0"
                multiple={multiple}
                accept={task.csv ? '.csv,text/csv' : undefined}
                onChange={(e) => load(Array.from(e.target.files ?? []))}
              />
            </label>
            {files.length > 0 && files.length <= task.max && (
              <div className="mt-3">
                <p className="mb-1 font-medium">{example ? 'Example files' : 'Selected files'}</p>
                <ol
                  className="max-h-36 list-inside list-decimal overflow-auto text-muted-foreground"
                  tabIndex={0}
                >
                  {files.map((f, i) => (
                    <li key={i} className="break-all py-0.5">
                      <bdi>{f.name}</bdi> · {formatBytes(f.size)}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
          <p className="leading-relaxed">{task.help}</p>
          {Object.entries(task.fields).map(([key, field]) => {
            if (field.when && options.mode !== field.when) return null;
            const choices = key === 'column' ? headers : field.choices;
            if (key === 'column' && !choices) return null;
            const props = {
              disabled: !ready,
              value: options[key] || choices?.[0] || '',
              onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                setResult(undefined);
                setOptions({ ...options, [key]: e.target.value });
              },
            };
            return (
              <label key={key} className="grid min-w-0 gap-1.5">
                <span className="font-medium">{field.label}</span>
                {choices ? (
                  <select
                    className="h-11 w-full min-w-0 rounded-md border bg-background px-2 text-base md:text-sm"
                    {...props}
                  >
                    {choices.map((choice) => (
                      <option key={choice} value={choice}>
                        {choice}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    className="h-11 text-base md:text-sm"
                    inputMode={key === 'rows' ? 'numeric' : 'text'}
                    {...props}
                  />
                )}
              </label>
            );
          })}
          <p className="border-t pt-3 text-muted-foreground">Try the example. {task.example}</p>
        </div>
      </Panel>
      <Panel className="min-w-0 lg:sticky lg:top-20">
        <PanelHeader title="Result" className="h-auto min-h-12 flex-wrap py-1">
          {output?.filename === 'duplicates.txt' && (
            <CopyButton value={output.data as string} label="Copy report" />
          )}
          <DownloadButton
            disabled={!output}
            size="default"
            variant="default"
            className="h-10"
            filename={output?.filename ?? ''}
            mime={mime}
            data={output?.data ?? ''}
            label={ext ? 'Download ' + ext.toUpperCase() : 'Download'}
          />
        </PanelHeader>
        <div className="min-h-36 p-4 text-sm">
          <p role="status" className="font-medium">
            {output
              ? output.summary
              : result
              ? ''
              : files.length
              ? 'Preparing files…'
              : 'Choose a file or try the example to preview the result.'}
          </p>
          {typeof result === 'string' && (
            <p role="alert" className="break-words text-destructive">
              {result}
            </p>
          )}
          {output && (
            <pre
              tabIndex={0}
              aria-label="Result preview"
              data-result
              className="mt-3 max-h-[45vh] overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted/50 p-3 font-mono leading-relaxed"
            >
              {output.preview.slice(0, 20000)}
              {output.preview.length > 20000 && '\n… Preview shortened. Download for the full result.'}
            </pre>
          )}
        </div>
        <div className="border-t p-3 text-xs leading-relaxed text-muted-foreground">
          Files stay in your browser. Originals are unchanged.
          {task.csv &&
            ' Use comma-separated UTF-8 files with up to 200,000 cells and 500 columns. Import untrusted values as plain text to avoid spreadsheet formulas.'}
        </div>
      </Panel>
    </section>
  );
}
