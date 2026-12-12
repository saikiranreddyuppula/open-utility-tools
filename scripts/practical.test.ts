import { expect, test } from 'bun:test';
import { TOOLS, getToolComponent } from '../lib/registry';
import { home } from '../lib/practical/home';
import { planning } from '../lib/practical/planning';
import { data } from '../lib/practical/data';
import { development } from '../lib/practical/development';
import { quantum, signatureExample } from '../lib/practical/quantum';
import { evaluate, examples } from '../lib/practical/model';

const all = [...home, ...planning, ...data, ...development, ...quantum];
const expected: Record<string, string> = {
  'recipe-scaler': '2.25 cups flour',
  'grocery-combiner': '350 g',
  'bread-formula': '867.1 g',
  'coffee-brew-ratio': '480 g',
  'paint-shopping-list': '2 cans',
  'tile-layout': '11 boxes for 85 tiles',
  'garden-bed-fill': '350 L (9 bags)',
  'wall-gallery-spacing': '6 in',
  'cut-list-optimizer': '3 boards',
  'appliance-energy-cost': '5.67',
  'ev-charge-plan': '50 kWh',
  'water-tank-balance': '130 L',
  'trip-settlement': 'Lee pays Sam   15.00',
  'roommate-rent': '1080.00',
  'subscription-calendar': '179.88',
  'road-trip-cost': '120.80',
  'event-run-sheet': '17:50 - 18:50',
  'calendar-free-slots': '15:00 - 17:00',
  'deadline-backplanner': '2026-12-13 to 2026-12-17',
  'calendar-invite': 'LOCATION:Town hall\\, Room 3\r\n',
  'round-robin-fixtures': 'Round 5',
  'seating-groups': 'Table 1 (8/8)',
  'ranked-choice-count': 'Winner   Park',
  'final-exam-target': '99.34%',
  'subtitle-sync': '00:00:01,500 --> 00:00:04,000',
  'csv-lookup-join': 'B,2,Hat\nC,1,',
  'csv-unpivot': 'Lima,Feb,23',
  'table-reconcile': 'open → closed',
  'translation-parity': 'Missing /nav/home',
  'sample-gaps': '2 missing',
  'topological-batches': 'Stage 3   bundle, test',
  'request-percentiles': 'p95   550',
  'slo-error-budget': 'Remaining   25',
  'worker-capacity': '14 workers',
  'trace-waterfall': 'Active 46 ms / Idle 10 ms',
  'log-template-counter': '2 × Job # took # ms',
  'histogram-quantile': '91.6667',
  'glob-preview': 'Match   src/lib/index.ts',
  'source-map-lookup': 'src/main.ts:5:2',
  'npm-version-skew': '1.2.0, 2.0.0',
  'spdx-license-inventory': 'Review (1)   core',
  'git-churn': 'src   +54 / -13',
  'release-note-grouper': 'Breaking changes',
  'lcov-uncovered': 'Missing 2, 3',
  'container-image-reference': 'library/alpine',
  'pod-bin-capacity': '11 pods per node',
  'sitemap-xml': 'a=1&amp;b=2',
  'markdown-reference-audit': 'Missing faq\nUnused old',
  'bundle-budget': '7.2266 KiB over',
  'feature-rollout': 'On    sample-1',
  'pqc-standards-lab': 'Ciphertext and shared secret match',
  'pqc-signature-check': 'Valid signature',
};
test('catalog matches unique website routes and metadata', () => {
  expect(all).toHaveLength(52);
  expect(new Set(all.map((t) => t.slug)).size).toBe(52);
  expect(TOOLS.length).toBeGreaterThanOrEqual(1037);
  for (const t of all) {
    const meta = TOOLS.find((m) => m.slug === t.slug)!;
    expect(meta.name).toBe(t.name);
    expect(meta.websiteOnly).toBe(true);
    expect(meta.relatedTools.every((r) => TOOLS.some((x) => x.slug === r && r !== t.slug))).toBe(
      true,
    );
    expect(getToolComponent(t.slug)).toBeFunction();
  }
});
for (const t of all)
  test(t.slug + ' example and incomplete input', () => {
    const sample = examples(t);
    expect(evaluate(t, sample)).toContain(expected[t.slug]!);
    expect(() => evaluate(t, { ...sample, [Object.keys(t.fields)[0]!]: '' })).toThrow();
  });
function run(slug: string, values: Record<string, string>) {
  const t = all.find((t) => t.slug === slug)!;
  return evaluate(t, { ...examples(t), ...values });
}
test('calculations and boundary cases', () => {
  expect(run('trip-settlement', { list: 'A, 0.01\nB, 0\nC, 0' })).toContain('Already settled');
  expect(run('calendar-free-slots', { busy: '08:00-19:00' })).toBe('No matching gaps');
  expect(run('topological-batches', { input: 'a: b\nb: a' })).toContain('Cycle');
  expect(run('csv-lookup-join', { a: 'sku,qty\nA,"3,000"' })).toContain('A,"3,000",Cap');
  expect(run('feature-rollout', { percent: '0' })).not.toContain('On ');
  expect(run('round-robin-fixtures', { list: 'A\nB\nC\nD' }).match(/ vs /g)).toHaveLength(6);
  expect(
    run('subscription-calendar', { from: '2024-02-01', list: 'Gym, 1, 2024-02-29, 1' }),
  ).toContain('2024-03-29');
});
test('invalid input does not produce a usable result', () => {
  for (const [slug, values] of Object.entries({
    'recipe-scaler': { list: '1/0 cup flour' },
    'subtitle-sync': { shift: '-5000' },
    'sitemap-xml': { input: 'https://a.org\nhttps://b.org' },
    'csv-lookup-join': { b: 'sku,col\nA,1\nA,2' },
    'csv-unpivot': { input: 'name,x\n"A,1' },
    'sample-gaps': { input: 'yesterday' },
    'deadline-backplanner': { due: '2026-02-29' },
    'ev-charge-plan': { start: '90' },
    'pod-bin-capacity': { mc: '0' },
    'histogram-quantile': { input: '10,4\n+Inf,3' },
    'pqc-signature-check': { pk: 'zz' },
  }))
    expect(() => run(slug, values)).toThrow();
});
for (const algorithm of ['ML-DSA-65', 'SLH-DSA-SHA2-128f'])
  test(algorithm + ' known answer and changed bytes', () => {
    const values = signatureExample(algorithm);
    expect(run('pqc-signature-check', values)).toContain('Valid signature');
    expect(run('pqc-signature-check', { ...values, message: values.message + 'FF' })).toContain(
      'Invalid signature',
    );
    expect(run('pqc-standards-lab', { algorithm, mode: 'Change one byte' })).toContain(
      'Invalid signature',
    );
  });
test('ML-KEM-768 changed randomness', () => {
  expect(run('pqc-standards-lab', { mode: 'Change one byte' })).toContain('Vector mismatch');
});
