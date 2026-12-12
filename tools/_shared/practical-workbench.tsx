'use client';

import { useState } from 'react';
import { Eraser, RotateCcw } from 'lucide-react';
import { Panel, PanelHeader } from '@/components/tools/panel';
import { CopyButton } from '@/components/tools/copy-button';
import { DownloadButton } from '@/components/tools/download-button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { evaluate, examples, type Utility, type Values } from '@/lib/practical/model';

export function PracticalWorkbench({
  tool,
  sample,
}: {
  tool: Utility;
  sample?: (algorithm: string) => Values;
}) {
  const [values, setValues] = useState<Values>(() => examples(tool));
  const [cleared, setCleared] = useState(false);
  const ext = tool.extension ?? 'txt';
  let output = '',
    error = '';
  if (!cleared) {
    try {
      output = evaluate(tool, values);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Check your input.';
    }
  }
  const load = (next: Values) => {
    setValues(next);
    setCleared(false);
  };
  const fields = Object.entries(tool.fields);
  const large = tool.category === 'data' || tool.category === 'web' || tool.category === 'crypto';
  return (
    <section aria-label={tool.name} className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
      <Panel className="min-w-0">
        <PanelHeader title="Inputs" className="h-auto min-h-11 flex-wrap py-1">
          {sample ? (
            tool.fields.algorithm!.choices!.map((name, i) => (
              <Button key={name} size="sm" variant="ghost" onClick={() => load(sample(name))}>
                {i ? 'SLH' : 'ML'} sample
              </Button>
            ))
          ) : (
            <Button size="sm" variant="ghost" onClick={() => load(examples(tool))}>
              <RotateCcw />
              Example
            </Button>
          )}
          {fields.some(([, f]) => f.type !== 'select') && (
            <Button
              size="sm"
              variant="ghost"
              aria-label="Clear inputs"
              title="Clear inputs"
              onClick={() => {
                setCleared(true);
                setValues(
                  Object.fromEntries(
                    fields.map(([k, f]) => [
                      k,
                      f.type === 'select' ? (values[k] ?? f.example) : '',
                    ]),
                  ),
                );
              }}
            >
              <Eraser />
            </Button>
          )}
        </PanelHeader>
        <p className="px-4 pt-3 text-sm leading-relaxed text-muted-foreground">{tool.help}</p>
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
          {fields.map(([key, f]) => {
            const id = tool.slug + '-' + key;
            const value = values[key] ?? '';
            const update = (v: string) => load({ ...values, [key]: v });
            return (
              <div
                key={key}
                className={
                  ['area', 'text', 'select'].includes(f.type) ? 'col-span-full min-w-0' : 'min-w-0'
                }
              >
                <label className="mb-1 block text-sm font-medium" htmlFor={id}>
                  {f.label}
                </label>
                {f.type === 'area' ? (
                  <Textarea
                    id={id}
                    spellCheck={false}
                    value={value}
                    onChange={(e) => update(e.target.value)}
                    className="field-sizing-fixed h-28 resize-y break-all font-mono text-base md:text-sm"
                  />
                ) : f.type === 'select' ? (
                  <select
                    className="h-10 w-full rounded-md border bg-background px-2 text-base md:text-sm"
                    id={id}
                    value={value}
                    onChange={(e) => update(e.target.value)}
                  >
                    {f.choices!.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id={id}
                    className="h-10 w-full min-w-0"
                    type={f.type}
                    min={f.min}
                    max={f.max}
                    step={f.type === 'number' ? (f.whole ? 1 : 'any') : undefined}
                    value={value}
                    onChange={(e) => update(e.target.value)}
                  />
                )}
              </div>
            );
          })}
        </div>
      </Panel>
      <Panel className="min-w-0 lg:sticky lg:top-20">
        <PanelHeader title="Result" className="h-11">
          <CopyButton disabled={!output} value={output} />
          <DownloadButton
            size="icon-sm"
            disabled={!output}
            filename={tool.slug + '.' + ext}
            data={output}
            mime={ext === 'ics' ? 'text/calendar;charset=utf-8' : 'text/plain;charset=utf-8'}
          />
        </PanelHeader>
        <div aria-live="polite" aria-atomic="true" className="min-h-36 p-4">
          {error ? (
            <p role="alert" className="break-words text-sm text-destructive">
              {error}
            </p>
          ) : output ? (
            <pre
              data-result
              tabIndex={0}
              aria-label="Result"
              className={
                'max-h-[55vh] overflow-auto whitespace-pre-wrap break-words font-mono leading-relaxed tabular-nums ' +
                (large ? 'text-sm' : 'text-base')
              }
            >
              {output}
            </pre>
          ) : (
            <p className="text-sm text-muted-foreground">Waiting for input</p>
          )}
        </div>
        {ext === 'csv' && (
          <p className="border-t px-4 py-2 text-xs text-muted-foreground">
            Values are preserved. Import untrusted CSV as plain text to avoid spreadsheet formulas.
          </p>
        )}
      </Panel>
    </section>
  );
}
