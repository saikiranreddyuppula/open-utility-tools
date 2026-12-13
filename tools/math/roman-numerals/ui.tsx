'use client';

import { useState } from 'react';

import { Input } from '@/components/ui/input';
import { Panel, PanelHeader } from '@/components/tools/panel';
import { CopyButton } from '@/components/tools/copy-button';
import { ErrorBanner } from '@/components/tools/error-banner';
import { toRoman, fromRoman } from '@/lib/math/roman';

export default function RomanNumeralsTool() {
  const [num, setNum] = useState('2024');
  const [roman, setRoman] = useState('MMXXIV');
  const [error, setError] = useState<string | null>(null);

  const onNum = (v: string) => {
    setNum(v);
    if (!v.trim()) {
      setRoman('');
      setError(null);
      return;
    }
    try {
      setRoman(toRoman(Number(v)));
      setError(null);
    } catch (e) {
      setRoman('');
      setError(e instanceof Error ? e.message : 'Invalid');
    }
  };

  const onRoman = (v: string) => {
    setRoman(v.toUpperCase());
    if (!v.trim()) {
      setNum('');
      setError(null);
      return;
    }
    try {
      setNum(String(fromRoman(v)));
      setError(null);
    } catch (e) {
      setNum('');
      setError(e instanceof Error ? e.message : 'Invalid');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Panel>
        <div className="divide-y">
          <div className="flex items-center gap-3 px-3 py-3">
            <label
              htmlFor="integer"
              className="w-24 shrink-0 text-2xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              Integer
            </label>
            <Input
              id="integer"
              aria-invalid={!!error && !!num}
              aria-describedby={error ? 'roman-error' : undefined}
              value={num}
              onChange={(e) => onNum(e.target.value)}
              type="number"
              min={1}
              max={3999}
              className="flex-1 font-mono"
            />
            <CopyButton
              label="Copy integer"
              value={num}
              size="icon-sm"
              disabled={!!error || !num}
            />
          </div>
          <div className="flex items-center gap-3 px-3 py-3">
            <label
              htmlFor="roman"
              className="w-24 shrink-0 text-2xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              Roman
            </label>
            <Input
              id="roman"
              aria-invalid={!!error && !!roman}
              aria-describedby={error ? 'roman-error' : undefined}
              value={roman}
              onChange={(e) => onRoman(e.target.value)}
              className="flex-1 font-mono text-base tracking-widest"
            />
            <CopyButton
              label="Copy Roman numeral"
              value={roman}
              size="icon-sm"
              disabled={!!error || !roman}
            />
          </div>
        </div>
      </Panel>
      <ErrorBanner id="roman-error" error={error} />
      <span role="status" className="sr-only">
        {!error && num && `${num} equals ${roman}`}
      </span>
    </div>
  );
}
