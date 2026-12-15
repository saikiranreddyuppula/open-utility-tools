'use client';

import { useMemo, useState } from 'react';

import { Panel, PanelHeader, OptionsBar, Field, StatBar } from '@/components/tools/panel';
import { CopyButton } from '@/components/tools/copy-button';
import { ErrorBanner } from '@/components/tools/error-banner';
import { Input } from '@/components/ui/input';

function fmt(n: number): string {
  if (n === 0) return '0';
  // Below half a unit in the last displayed place, decimal rounding hides the sign and magnitude.
  const maximumFractionDigits = 8;
  if (Math.abs(n) < 0.5 * 10 ** -maximumFractionDigits) return Number(n.toPrecision(7)).toString();
  return n.toLocaleString(undefined, { maximumFractionDigits });
}

// Build a readable polynomial string from coefficients (highest degree first).
function polyToString(coeffs: number[]): string {
  const deg = coeffs.length - 1;
  const parts: string[] = [];
  coeffs.forEach((c, i) => {
    if (c === 0) return;
    const power = deg - i;
    const abs = Math.abs(c);
    const sign = c < 0 ? '−' : '+';
    let term: string;
    if (power === 0) term = `${abs}`;
    else if (power === 1) term = abs === 1 ? 'x' : `${abs}x`;
    else term = abs === 1 ? `x^${power}` : `${abs}x^${power}`;
    parts.push(parts.length === 0 ? `${c < 0 ? '−' : ''}${term}` : ` ${sign} ${term}`);
  });
  return parts.length === 0 ? '0' : parts.join('');
}

// Horner evaluation: result = ((c0*x + c1)*x + c2)...
function horner(coeffs: number[], x: number): number {
  let acc = 0;
  for (const c of coeffs) {
    acc = acc * x + c;
  }
  return acc;
}

// Derivative coefficients (highest degree first).
function derivative(coeffs: number[]): number[] {
  const deg = coeffs.length - 1;
  if (deg <= 0) return [0];
  const out: number[] = [];
  for (let i = 0; i < coeffs.length - 1; i++) {
    const power = deg - i;
    const c = coeffs[i] ?? 0;
    out.push(c * power);
  }
  return out;
}

export default function PolynomialEvaluator() {
  const [coeffStr, setCoeffStr] = useState('1, -3, 2');
  const [xStr, setXStr] = useState('2');

  const result = useMemo(() => {
    const raw = coeffStr.split(',').map((s) => s.trim());
    if (raw.some((s) => !s)) {
      return { error: 'Missing coefficient. Enter 0 for a missing power.' };
    }
    const coeffs: number[] = [];
    for (const s of raw) {
      const v = Number(s);
      if (!Number.isFinite(v)) {
        return { error: `Invalid coefficient: "${s}".` };
      }
      coeffs.push(v);
    }
    if (coeffs.length > 200) {
      return { error: 'Keep the polynomial to at most 200 coefficients.' };
    }

    const x = Number(xStr.trim());
    if (xStr.trim() === '' || !Number.isFinite(x)) {
      return { field: 'x', error: 'Enter a valid value for x.' };
    }

    const firstNonzero = coeffs.findIndex((c) => c !== 0);
    const deriv = derivative(coeffs);
    const px = horner(coeffs, x);
    const dpx = horner(deriv, x);
    if (!deriv.every(Number.isFinite) || !Number.isFinite(px) || !Number.isFinite(dpx)) {
      return {
        field: 'range',
        error: 'The polynomial or its derivative exceeds the numeric range. Try smaller coefficients or a smaller absolute value of x.',
      };
    }

    return {
      polyStr: polyToString(coeffs),
      derivStr: polyToString(deriv),
      degree: firstNonzero === -1 ? 'undefined (zero polynomial)' : coeffs.length - 1 - firstNonzero,
      px,
      dpx,
      // Keep the evaluated operand round-trippable, independent of result rounding.
      xLabel: String(x),
    };
  }, [coeffStr, xStr]);

  const badX = result.field === 'x';
  const outOfRange = result.field === 'range';
  const badCoeffs = 'error' in result && !badX && !outOfRange;
  const controls = (
    <Panel>
      <OptionsBar>
        <Field
          htmlFor="coeffs"
          className="min-w-0"
          label="Coefficients (highest degree first, comma-separated)"
        >
          <Input
            id="coeffs"
            aria-invalid={badCoeffs}
            aria-describedby={badCoeffs || outOfRange ? 'poly-error' : undefined}
            value={coeffStr}
            onChange={(e) => setCoeffStr(e.target.value)}
            className="w-full max-w-72 font-mono"
            placeholder="1, -3, 2"
          />
        </Field>
        <Field htmlFor="poly-x" label="x">
          <Input
            id="poly-x"
            aria-invalid={badX}
            aria-describedby={badX || outOfRange ? 'poly-error' : undefined}
            value={xStr}
            onChange={(e) => setXStr(e.target.value)}
            inputMode="decimal"
            className="w-28 font-mono"
          />
        </Field>
      </OptionsBar>
    </Panel>
  );
  if ('error' in result) {
    return (
      <div className="space-y-4">
        {controls}
        <ErrorBanner id="poly-error" className="text-foreground" error={result.error} />
      </div>
    );
  }

  const rows: { label: string; value: string }[] = [
    { label: 'P(x)', value: result.polyStr },
    { label: `P(${result.xLabel})`, value: fmt(result.px) },
    { label: "P'(x) derivative", value: result.derivStr },
    { label: `P'(${result.xLabel})`, value: fmt(result.dpx) },
  ];

  const copy = [
    `P(x) = ${result.polyStr}`,
    `P(${result.xLabel}) = ${fmt(result.px)}`,
    `P'(x) = ${result.derivStr}`,
    `P'(${result.xLabel}) = ${fmt(result.dpx)}`,
  ].join('\n');

  return (
    <div className="space-y-4">
      {controls}
      <span role="status" className="sr-only">
        At x = {result.xLabel}, value {fmt(result.px)}, derivative {fmt(result.dpx)}
      </span>
      <Panel>
        <PanelHeader title="Evaluation & derivative">
          <CopyButton label="Copy evaluation and derivative" value={copy} size="icon-sm" />
        </PanelHeader>
        <div className="grid grid-cols-1 gap-3 p-3">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-start justify-between gap-3 rounded-md border bg-muted/30 px-3 py-2"
            >
              <span className="min-w-0 break-all text-sm text-muted-foreground">{row.label}</span>
              <span className="flex min-w-0 items-start gap-2 font-mono text-sm">
                <span className="break-all text-right">{row.value}</span>
                <CopyButton label={`Copy ${row.label}`} value={row.value} size="icon-sm" />
              </span>
            </div>
          ))}
        </div>
        <StatBar className="h-auto min-h-7 py-1" items={[`Degree: ${result.degree}`, `x = ${result.xLabel}`, "Horner's method"]} />
      </Panel>
    </div>
  );
}
