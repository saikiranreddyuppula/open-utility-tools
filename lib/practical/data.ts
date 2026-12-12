import { parseCsv, toCsv } from '../data/csv';
import {
  area,
  check,
  count,
  define,
  fmt,
  line,
  num,
  pick,
  quantity,
  rows,
  sum,
  unique,
} from './model';
function table(raw: string) {
  check((raw.match(/"/g)?.length ?? 0) % 2 === 0, 'Close all CSV quotes.');
  const [headers, ...body] = parseCsv(raw.trim());
  check(
    headers?.length &&
      headers.every((h) => h.trim()) &&
      body.length &&
      body.every((r) => r.length === headers.length),
    'Provide CSV headers and rows of the same width.',
  );
  unique(headers);
  check(headers.length <= 1000, 'Limit CSV tables to 1,000 columns.');
  return {
    headers,
    body,
    index: (name: string) => {
      const i = headers.indexOf(name);
      check(i >= 0, 'Column missing: ' + name);
      return i;
    },
  };
}
const csv = (data: string[][]) => {
  check(
    sum(data.map((row) => sum(row.map((s) => s.length + 2)))) < 1000000,
    'Reduce the number of CSV rows or columns.',
  );
  return toCsv(data);
};
export function object(raw: string): Record<string, unknown> {
  const obj = JSON.parse(raw);
  check(obj && typeof obj === 'object' && !Array.isArray(obj), 'Expected a JSON object.');
  return obj;
}
function keys(obj: Record<string, unknown>, prefix = '', depth = 0): Map<string, string> {
  check(depth < 80, 'Translation tree is too deep.');
  const output = new Map<string, string>();
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix + '/' + k.replaceAll('~', '~0').replaceAll('/', '~1');
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [key, value] of keys(v as Record<string, unknown>, path, depth + 1))
        output.set(key, value);
    } else {
      check(typeof v === 'string', 'Translation leaves must be strings.');
      output.set(path, v);
    }
  }
  return output;
}
const samples = area('Durations in ms', '15\n20\n20\n30\n40\n50\n220\n550');
export const data = [
  define(
    'data',
    'csv-lookup-join',
    'CSV Lookup Join',
    'spreadsheet vlookup combine merge',
    'Append columns from a lookup table by matching a named key.',
    'Use one unique lookup row per key. Left join keeps unmatched rows with empty cells. Keys match exactly.',
    {
      key: line('Shared key', 'sku'),
      mode: pick('Join', 'Left', 'Inner'),
      a: area('Rows', 'sku,qty\nA,3\nB,2\nC,1'),
      b: area('Lookup', 'sku,item\nA,Cap\nB,Hat'),
    },
    ({ key, mode, a, b }) => {
      const left = table(a),
        right = table(b),
        i = left.index(key),
        j = right.index(key);
      const extra = (row: string[]) => row.filter((_, k) => k !== j);
      const names = extra(right.headers);
      check(
        names.length && left.body.length * (names.length + 1) < 100000,
        'Check lookup columns or reduce table size.',
      );
      const lookup = new Map(right.body.map((r) => [r[j]!, extra(r)]));
      check(
        lookup.size === right.body.length && !lookup.has(''),
        'Use unique non-empty lookup keys.',
      );
      return csv([
        unique([...left.headers, ...names]),
        ...left.body
          .filter((r) => mode === 'Left' || lookup.has(r[i]!))
          .map((r) => [...r, ...(lookup.get(r[i]!) || names.map(() => ''))]),
      ]);
    },
    'csv',
  ),
  define(
    'data',
    'csv-unpivot',
    'CSV Unpivot',
    'spreadsheet melt tidy reshape',
    'Turn measurement columns into rows and preserve identifier columns.',
    'List identifier columns separated by commas. Each remaining column produces one field and value row.',
    {
      ids: line('Keep columns', 'city'),
      input: area('Wide CSV', 'city,Jan,Feb\nParis,4,7\nLima,22,23'),
    },
    ({ ids, input }) => {
      const t = table(input),
        names = unique(ids.split(',').map((x) => x.trim())),
        idx = names.map(t.index);
      const fields = t.headers.map((_, i) => i).filter((i) => !idx.includes(i));
      check(
        fields.length && t.body.length * fields.length * (idx.length + 2) <= 100000,
        'Leave at least one measurement and limit output to 100,000 cells.',
      );
      return csv([
        unique([...names, 'field', 'value']),
        ...t.body.flatMap((row) =>
          fields.map((i) => [...idx.map((j) => row[j]!), t.headers[i]!, row[i]!]),
        ),
      ]);
    },
    'csv',
  ),
  define(
    'data',
    'table-reconcile',
    'CSV Change Report',
    'reconcile audit snapshots records',
    'Find inserted, removed and edited records by ID even when rows move.',
    'Use the same columns in both snapshots. Row and column order can differ. Values compare as strings.',
    {
      key: line('Unique key', 'id'),
      a: area('Before', 'id,state\n1,new\n2,open'),
      b: area('After', 'id,state\n2,closed\n3,new'),
    },
    ({ key, a, b }) => {
      const left = table(a),
        right = table(b);
      function index(t: ReturnType<typeof table>) {
        const k = t.index(key),
          map = new Map(t.body.map((r) => [r[k]!, r]));
        check(map.size === t.body.length && !map.has(''), 'IDs must be unique and non-empty.');
        return map;
      }
      const old = index(left),
        next = index(right);
      check(left.headers.length === right.headers.length, 'Match both header sets.');
      const order = left.headers.map(right.index),
        changes: string[] = [];
      for (const [id, r] of old) {
        const current = next.get(id);
        if (!current) {
          changes.push('Removed ' + id);
          continue;
        }
        r.forEach((v, i) => {
          if (v !== current[order[i]!])
            changes.push(
              'Edited ' + id + ' / ' + left.headers[i] + '   ' + v + ' → ' + current[order[i]!],
            );
        });
      }
      for (const id of next.keys()) if (!old.has(id)) changes.push('Added ' + id);
      check(sum(changes.map((x) => x.length)) <= 1000000, 'Reduce the number of changed records.');
      return changes.join('\n') || 'No changes';
    },
  ),
  define(
    'data',
    'translation-parity',
    'Translation Key Checker',
    'i18n l10n locale placeholders',
    'Compare nested language files for missing keys and mismatched placeholders.',
    'Use JSON objects with string leaves. Checks simple {name} and {{name}} variables. Paths use JSON Pointer notation.',
    {
      a: area('Source locale', '{"nav":{"home":"Home"},"welcome":"Hello {name}"}'),
      b: area('Translation', '{"welcome":"Hola {user}","exit":"Salir"}'),
    },
    ({ a, b }) => {
      const src = keys(object(a)),
        target = keys(object(b)),
        issues: string[] = [];
      const tokens = (s: string) => (s.match(/\{\{?[\w.]+\}?\}/g) || []).sort().join(' ');
      for (const [k, v] of src) {
        if (!target.has(k)) issues.push('Missing ' + k);
        else if (tokens(v) !== tokens(target.get(k)!))
          issues.push(
            'Variables ' + k + '   expected ' + tokens(v) + '   found ' + tokens(target.get(k)!),
          );
      }
      for (const k of target.keys()) if (!src.has(k)) issues.push('Extra ' + k);
      return issues.join('\n') || 'Keys and variables match';
    },
  ),
  define(
    'data',
    'sample-gaps',
    'Time Series Gap Finder',
    'metrics telemetry missing samples',
    'Find holes, duplicates and off-grid times in a timestamp series.',
    'Enter one ISO timestamp with offset per line. The earliest time sets the expected grid. Only gaps between samples are reported.',
    {
      seconds: count('Expected interval (s)', 60, 86400),
      input: area(
        'Sample times',
        '2026-05-01T11:00:00Z\n2026-05-01T11:03:00Z\n2026-05-01T11:03:00Z',
      ),
    },
    ({ seconds, input }) => {
      const times = rows(input)
        .map((s) => {
          check(
            /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(s) && Number.isFinite(Date.parse(s)),
            'Use ISO dates including a zone.',
          );
          return Date.parse(s);
        })
        .sort((a, b) => a - b);
      const log: string[] = [],
        step = +seconds * 1000;
      let next = times[0]!;
      for (const [i, t] of times.entries()) {
        const date = new Date(t).toISOString();
        if (t === times[i - 1]) log.push('Duplicate ' + date);
        else if ((t - times[0]!) % step) log.push('Off grid ' + date);
        else {
          if (t > next)
            log.push((t - next) / step + ' missing from ' + new Date(next).toISOString());
          next = t + step;
        }
      }
      return log.join('\n') || 'No gaps detected';
    },
  ),
  define(
    'data',
    'topological-batches',
    'Dependency Build Order',
    'dag graph jobs parallel',
    'Group dependent jobs into parallel stages and flag blocked work.',
    'Use job: prerequisite, prerequisite per line. Unlisted prerequisites become independent source jobs.',
    {
      input: area(
        'Dependencies',
        'deploy: test, bundle\ntest: build\nbundle: build\nbuild: lint, types',
      ),
    },
    ({ input }) => {
      const deps = new Map<string, Set<string>>();
      for (const row of rows(input)) {
        const [key, list, ...extra] = row.split(':').map((x) => x.trim());
        check(
          key && list !== undefined && !extra.length && !deps.has(key),
          'Use one unique job name followed by a colon.',
        );
        deps.set(
          key,
          new Set(
            list
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean),
          ),
        );
      }
      const pending = new Set([...deps.keys(), ...[...deps.values()].flatMap((s) => [...s])]);
      check(pending.size <= 1000, 'Limit the graph to 1,000 jobs.');
      const log: string[] = [];
      while (pending.size) {
        const batch = [...pending].filter(
          (k) => ![...(deps.get(k) || [])].some((x) => pending.has(x)),
        );
        if (!batch.length) {
          log.push('Cycle or blocked by cycle   ' + [...pending].join(', '));
          break;
        }
        batch.forEach((k) => pending.delete(k));
        log.push('Stage ' + (log.length + 1) + '   ' + batch.sort().join(', '));
      }
      return log.join('\n');
    },
  ),
  define(
    'data',
    'request-percentiles',
    'Request Latency Percentiles',
    'metrics p95 p99 performance',
    'Measure tail latency and the share of requests within a target.',
    'Use one nonnegative duration per line. Percentiles use nearest rank. Equal values count as within the target.',
    {
      target: num('Target (ms)', 100),
      samples,
    },
    ({ target, samples }) => {
      const values = rows(samples, 30000)
        .map((x) => quantity(x, true))
        .sort((a, b) => a - b);
      return (
        [50, 90, 95, 99, 100]
          .map((p) => 'p' + p + '   ' + values[Math.ceil((values.length * p) / 100) - 1] + ' ms')
          .join('\n') +
        '\nWithin target   ' +
        fmt((values.filter((n) => n <= +target).length * 100) / values.length) +
        '%'
      );
    },
  ),
  define(
    'web',
    'slo-error-budget',
    'SLO Error Budget',
    'sre availability reliability downtime',
    'Calculate remaining failed requests and budget burn for a request SLO.',
    'Use the observed requests for one window. Burn compares the observed failure rate with the allowed rate. Fractional failures are rounded down.',
    {
      target: num('Success target (%)', 99.9, 0.01, 99.99999),
      requests: count('Requests', 100000, 1e9),
      failed: count('Failures', 75, 1e9, 0),
    },
    ({ target, requests, failed }) => {
      check(+failed <= +requests, 'Failures exceed requests.');
      const limit = ((100 - +target) * +requests) / 100;
      const budget = Math.floor(limit + 1e-7);
      return (
        'Allowed   ' +
        budget +
        '\nRemaining   ' +
        (budget - +failed) +
        '\nBurn rate   ' +
        fmt(+failed / limit) +
        '×'
      );
    },
  ),
  define(
    'web',
    'worker-capacity',
    'Worker Pool Sizing',
    'queue throughput concurrency workers',
    'Estimate steady-state concurrency and the time needed to drain a backlog.',
    'Assumes identical workers and one job per worker at a time. Excludes startup and scheduling costs.',
    {
      rate: num('Arrivals per second', 45, 0.001),
      ms: num('Mean job time (ms)', 220, 0.001),
      util: num('Target utilization (%)', 75, 1, 99),
      queue: count('Waiting jobs', 300, 1e9, 0),
    },
    ({ rate, ms, util, queue }) => {
      const busy = (+rate * +ms) / 1000,
        workers = Math.ceil((busy * 100) / +util),
        capacity = (workers * 1000) / +ms;
      return (
        workers +
        ' workers\nAverage busy   ' +
        fmt(busy) +
        '\nCapacity   ' +
        fmt(capacity) +
        ' jobs/s\nDrain time   ' +
        fmt(+queue / (capacity - +rate)) +
        ' s'
      );
    },
  ),
  define(
    'data',
    'trace-waterfall',
    'Trace Waterfall',
    'spans timing performance timeline',
    'Visualize overlapping operations and measure active versus idle time.',
    'Enter label, relative start ms, duration ms per line. Bars show relative time. Overlap counts only once toward active time.',
    {
      input: area('Spans', 'render, 0, 20\ndata, 5, 35\npaint, 50, 6'),
    },
    ({ input }) => {
      const spans = rows(input)
        .map((s) => {
          const [name, a, b, ...other] = s.split(',').map((x) => x.trim());
          check(name && a && b && !other.length, 'Each span needs a name, start and duration.');
          const start = quantity(a, true);
          return { name, start, end: start + quantity(b) };
        })
        .sort((a, b) => a.start - b.start);
      const total = Math.max(...spans.map((s) => s.end));
      let cursor = 0,
        idle = 0;
      const parts = spans.map((s) => {
        idle += Math.max(0, s.start - cursor);
        cursor = Math.max(cursor, s.end);
        const x = Math.floor((s.start / total) * 24);
        return (
          ' '.repeat(x) +
          '█'.repeat(Math.ceil((s.end / total) * 24) - x) +
          ' ' +
          s.name +
          ' ' +
          fmt(s.end - s.start) +
          ' ms'
        );
      });
      return 'Active ' + fmt(total - idle) + ' ms / Idle ' + fmt(idle) + ' ms\n' + parts.join('\n');
    },
  ),
  define(
    'data',
    'log-template-counter',
    'Log Pattern Counter',
    'logs group normalize events',
    'Group repeated log messages with changing timestamps, IDs and numbers.',
    'Use public or synthetic log lines. Normalization is heuristic and can group distinct messages. No sensitive data filtering.',
    {
      input: area(
        'Log lines',
        '2026-04-18T12:10:11Z Job 123 took 50 ms\n2026-04-18T12:10:12Z Job 204 took 80 ms\nQueue empty',
      ),
    },
    ({ input }) => {
      const freq = new Map<string, number>();
      for (const row of rows(input, 10000)) {
        const key = row
          .replace(/^\d{4}-\d\d-\d\dT\S+\s*/, '')
          .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, '<id>')
          .replace(/\b\d+(?:\.\d+)?\b/g, '#');
        freq.set(key, (freq.get(key) || 0) + 1);
      }
      return [...freq]
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => n + ' × ' + k)
        .join('\n');
    },
  ),
  define(
    'data',
    'histogram-quantile',
    'Histogram Quantile Estimate',
    'prometheus metrics buckets latency',
    'Estimate a quantile from cumulative monitoring buckets when raw samples are unavailable.',
    'Use upper bound, cumulative count. End with +Inf. Assumes nonnegative observations and uniform distribution within each bucket.',
    {
      p: num('Percentile', 95, 0.001, 100),
      input: area('Cumulative buckets', '10, 20\n50, 80\n100, 98\n+Inf, 100'),
    },
    ({ input, p }) => {
      let last = 0,
        prev = 0;
      const bins = rows(input).map((x) => {
        const [limit, n, ...extra] = x.split(',').map((v) => v.trim());
        check(limit && n && !extra.length, 'Check bucket format.');
        const max = limit === '+Inf' ? Infinity : quantity(limit),
          total = quantity(n, true);
        check(
          max > last && total >= prev && Number.isInteger(total),
          'Use increasing bounds and nondecreasing whole counts.',
        );
        const bin = { last, prev, max, total };
        last = max;
        prev = total;
        return bin;
      });
      check(last === Infinity && prev > 0, 'End with a nonzero +Inf bucket.');
      const rank = (prev * +p) / 100,
        b = bins.find((b) => b.total >= rank)!;
      return b.max === Infinity
        ? 'Above ' + b.last + ' (unbounded bucket)'
        : 'Estimate   ' +
            fmt(b.last + ((b.max - b.last) * (rank - b.prev)) / (b.total - b.prev)) +
            '\nBucket   ' +
            b.last +
            ' to ' +
            b.max;
    },
  ),
];
