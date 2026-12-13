'use client';

import Link from 'next/link';
import { useState } from 'react';
import { parseColor as parseHex } from '@/lib/color/convert';
import { Panel, PanelHeader, OptionsBar, Field, StatBar } from '@/components/tools/panel';
import { CopyButton } from '@/components/tools/copy-button';
import { ErrorBanner } from '@/components/tools/error-banner';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface RGB {
  r: number;
  g: number;
  b: number;
}

type BlendMode =
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion';

const MODES: { value: BlendMode; label: string }[] = [
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge' },
  { value: 'color-burn', label: 'Color Burn' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'difference', label: 'Difference' },
  { value: 'exclusion', label: 'Exclusion' },
];

const NAMED: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  yellow: '#ffff00',
  gray: '#808080',
  grey: '#808080',
};

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

const NUMBER = /^[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?$/;

function parseOpaqueColor(raw: string): RGB | null {
  const s = raw.trim().toLowerCase();
  const hex = Object.hasOwn(NAMED, s) ? NAMED[s] : s;
  if (hex && /^#[0-9a-f]{3,8}$/.test(hex)) {
    const color = parseHex(hex);
    return color?.a === 1 ? color : null;
  }

  const body = /^rgba?\(([^()]+)\)$/.exec(s)?.[1]?.trim();
  if (!body) return null;

  // Comma syntax and space/slash syntax have different separator rules.
  let channels: string[];
  let alpha: string | undefined;
  if (body.includes(',')) {
    channels = body.split(',').map((part) => part.trim());
    if (channels.length === 4) alpha = channels.pop();
  } else {
    const parts = body.split('/');
    if (parts.length > 2) return null;
    channels = parts[0]!.trim().split(/\s+/);
    alpha = parts[1]?.trim();
  }
  if (alpha !== undefined) {
    const percent = alpha.endsWith('%');
    const value = percent ? alpha.slice(0, -1) : alpha;
    if (!NUMBER.test(value) || Number(value) !== (percent ? 100 : 1)) return null;
  }
  if (channels.length !== 3 || !channels.every((v) => NUMBER.test(v))) return null;
  const values = channels.map(Number);
  if (values.some((v) => v < 0 || v > 255)) return null;
  return { r: values[0]!, g: values[1]!, b: values[2]! };
}

function toHex(c: RGB): string {
  const hx = (n: number): string => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${hx(c.r)}${hx(c.g)}${hx(c.b)}`;
}

/** Blend a single normalized channel (b = base, s = blend, both 0..1). */
function blendChannel(mode: BlendMode, b: number, s: number): number {
  switch (mode) {
    case 'multiply':
      return b * s;
    case 'screen':
      return b + s - b * s;
    case 'overlay':
      return b < 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s);
    case 'darken':
      return Math.min(b, s);
    case 'lighten':
      return Math.max(b, s);
    case 'color-dodge':
      return s >= 1 ? 1 : Math.min(1, b / (1 - s));
    case 'color-burn':
      return s <= 0 ? 0 : 1 - Math.min(1, (1 - b) / s);
    case 'hard-light':
      return s < 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s);
    case 'soft-light': {
      // W3C soft-light formula
      if (s <= 0.5) return b - (1 - 2 * s) * b * (1 - b);
      const d = b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b);
      return b + (2 * s - 1) * (d - b);
    }
    case 'difference':
      return Math.abs(b - s);
    case 'exclusion':
      return b + s - 2 * b * s;
    default:
      return b;
  }
}

function blend(mode: BlendMode, base: RGB, top: RGB): RGB {
  const ch = (bv: number, sv: number): number =>
    Math.round(clamp(blendChannel(mode, bv / 255, sv / 255), 0, 1) * 255);
  return { r: ch(base.r, top.r), g: ch(base.g, top.g), b: ch(base.b, top.b) };
}

export default function BlendModeTool() {
  const [base, setBase] = useState('#3498db');
  const [top, setTop] = useState('#e67e22');
  const [mode, setMode] = useState<BlendMode>('multiply');

  const bc = parseOpaqueColor(base);
  const tc = parseOpaqueColor(top);
  const out = bc && tc ? blend(mode, bc, tc) : null;
  const baseHex = bc ? toHex(bc) : undefined;
  const topHex = tc ? toHex(tc) : undefined;
  const result = out && {
    outHex: toHex(out),
    outRgb: `rgb(${out.r}, ${out.g}, ${out.b})`,
  };

  return (
    <div className="space-y-4">
      <Panel>
        <OptionsBar>
          <div className="flex items-end gap-2">
            <input
              type="color"
              value={baseHex ?? '#3498db'}
              onChange={(e) => setBase(e.target.value)}
              className="h-9 w-12 cursor-pointer rounded-md border p-1"
              aria-label="Base"
            />
            <Field label="Base color" htmlFor="blend-base">
              <Input
                id="blend-base"
                value={base}
                onChange={(e) => setBase(e.target.value)}
                aria-invalid={!bc}
                aria-describedby={!bc ? 'blend-base-error blend-help' : undefined}
                className="w-32 font-mono"
              />
            </Field>
          </div>
          <div className="flex items-end gap-2">
            <input
              type="color"
              value={topHex ?? '#e67e22'}
              onChange={(e) => setTop(e.target.value)}
              className="h-9 w-12 cursor-pointer rounded-md border p-1"
              aria-label="Blend"
            />
            <Field label="Blend color" htmlFor="blend-top">
              <Input
                id="blend-top"
                value={top}
                onChange={(e) => setTop(e.target.value)}
                aria-invalid={!tc}
                aria-describedby={!tc ? 'blend-top-error blend-help' : undefined}
                className="w-32 font-mono"
              />
            </Field>
          </div>
          <Field label="Blend mode" htmlFor="blend-mode">
            <Select value={mode} onValueChange={(v) => setMode(v as BlendMode)}>
              <SelectTrigger id="blend-mode" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODES.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </OptionsBar>
      </Panel>

      {!result ? (
        <div className="space-y-2">
          {!bc && <ErrorBanner className="text-foreground" id="blend-base-error" error="Enter a valid opaque base color." />}
          {!tc && <ErrorBanner className="text-foreground" id="blend-top-error" error="Enter a valid opaque blend color." />}
          <p id="blend-help" className="text-sm text-muted-foreground">
            Try #abc, #aabbcc, red or rgb(10, 20, 30). Use channels from 0 to 255 and alpha 1 or 100%.
            For transparency, use{' '}
            <Link className="underline" href="/tools/alpha-blend-over-background/">
              Alpha Blend Over Background
            </Link>.
          </p>
        </div>
      ) : (
        <Panel>
          <PanelHeader title="Blended result">
            <CopyButton value={`${result.outHex} / ${result.outRgb}`} label="Copy HEX and RGB" size="icon-sm" />
          </PanelHeader>
          <div className="grid gap-3 p-3 sm:grid-cols-3">
            <div className="overflow-hidden rounded-md border">
              <div className="h-20" style={{ backgroundColor: baseHex }} />
              <div className="text-2xs px-2 py-1 font-mono text-muted-foreground">base {baseHex}</div>
            </div>
            <div className="overflow-hidden rounded-md border">
              <div className="h-20" style={{ backgroundColor: topHex }} />
              <div className="text-2xs px-2 py-1 font-mono text-muted-foreground">blend {topHex}</div>
            </div>
            <div className="overflow-hidden rounded-md border ring-2 ring-ring">
              <div className="h-20" style={{ backgroundColor: result.outHex }} />
              <div className="text-2xs px-2 py-1 font-mono text-muted-foreground">result {result.outHex}</div>
            </div>
          </div>
          <div className="grid gap-3 px-3 pb-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2">
              <span className="text-sm text-muted-foreground">HEX</span>
              <span className="flex items-center gap-2 font-mono text-sm">
                {result.outHex}
                <CopyButton value={result.outHex} label="Copy HEX" size="icon-sm" />
              </span>
            </div>
            <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2">
              <span className="text-sm text-muted-foreground">RGB</span>
              <span className="flex items-center gap-2 font-mono text-sm">
                {result.outRgb}
                <CopyButton value={result.outRgb} label="Copy RGB" size="icon-sm" />
              </span>
            </div>
          </div>
          <StatBar items={[`${mode} of ${baseHex} × ${topHex} = ${result.outHex}`]} />
        </Panel>
      )}
    </div>
  );
}
