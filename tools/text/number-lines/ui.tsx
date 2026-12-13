'use client';

import { useCallback, useState } from 'react';
import { Field } from '@/components/tools/panel';
import { TextToolLayout } from '@/components/tools/text-tool';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export default function NumberLinesTool() {
  const [start, setStart] = useState('1');
  const [step, setStep] = useState('1');
  const [pad, setPad] = useState('0');
  const [separator, setSeparator] = useState('. ');
  const [skipBlank, setSkipBlank] = useState(false);

  const invalid =
    !start || !Number.isSafeInteger(+start)
      ? 'start'
      : !step || !Number.isSafeInteger(+step)
        ? 'step'
        : !pad || !Number.isInteger(+pad) || +pad < 0 || +pad > 100
          ? 'pad'
          : null;
  const transform = useCallback(
    (input: string) => {
      if (invalid) return '';
      if (!input) return '';
      const startNum = Number(start);
      const stepNum = Number(step);
      const padWidth = Number(pad);
      const lines = input.split('\n');
      let counter = startNum;

      const out = lines.map((line) => {
        if (skipBlank && line.trim() === '') return line;
        const label = String(Math.abs(counter)).padStart(padWidth, '0');
        const signed = counter < 0 ? `-${label}` : label;
        counter += stepNum;
        return `${signed}${separator}${line}`;
      });

      return out.join('\n');
    },
    [invalid, start, step, pad, separator, skipBlank],
  );

  return (
    <TextToolLayout
      transform={transform}
      deps={[start, step, pad, separator, skipBlank]}
      inputLabel="Text"
      outputLabel="Numbered"
      inputPlaceholder="Paste lines to number..."
      sample={'First line\nSecond line\nThird line'}
      downloadName="numbered.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          {invalid && (
            <p id="line-error" role="alert" className="w-full text-sm text-destructive">
              {invalid === 'pad'
                ? 'Use a whole padding width from 0 to 100.'
                : 'Start and step must be whole numbers.'}
            </p>
          )}
          <Field label="Start" htmlFor="line-start">
            <Input
              type="number"
              id="line-start"
              aria-invalid={invalid === 'start'}
              aria-describedby={invalid === 'start' ? 'line-error' : undefined}
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="w-24"
            />
          </Field>
          <Field label="Step" htmlFor="line-step">
            <Input
              type="number"
              id="line-step"
              aria-invalid={invalid === 'step'}
              aria-describedby={invalid === 'step' ? 'line-error' : undefined}
              value={step}
              onChange={(e) => setStep(e.target.value)}
              className="w-24"
            />
          </Field>
          <Field label="Zero-pad width" htmlFor="line-pad">
            <Input
              type="number"
              min={0}
              max={100}
              id="line-pad"
              aria-invalid={invalid === 'pad'}
              aria-describedby={invalid === 'pad' ? 'line-error' : undefined}
              value={pad}
              onChange={(e) => setPad(e.target.value)}
              className="w-24"
            />
          </Field>
          <Field label="Separator" htmlFor="line-separator">
            <Input
              id="line-separator"
              value={separator}
              onChange={(e) => setSeparator(e.target.value)}
              className="w-24"
              placeholder=". "
            />
          </Field>
          <div className="flex items-center gap-2 pb-2">
            <Switch id="skip-blank" checked={skipBlank} onCheckedChange={setSkipBlank} />
            <Label htmlFor="skip-blank">Skip blank lines</Label>
          </div>
        </div>
      }
    />
  );
}
