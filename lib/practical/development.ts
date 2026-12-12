import pico from 'picomatch';
import { TraceMap, originalPositionFor } from '@jridgewell/trace-mapping';
import { area, check, count, define, fmt, line, num, pick, rows, sum, unique } from './model';
import { object } from './data';
function record(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
function wrapUrl(raw: string) {
  const u = new URL(raw);
  check(
    ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password && !u.hash,
    'Use HTTP(S) URLs without credentials or fragments.',
  );
  return u;
}
export const development = [
  define(
    'web',
    'glob-preview',
    'File Glob Preview',
    'glob wildcard files paths',
    'Preview which project paths match a file pattern.',
    'Use slash-separated paths with *, **, ? or character classes. Braces, negation and extended globs are disabled.',
    {
      pattern: line('Glob', 'src/**/*.ts'),
      dot: pick('Dot files', 'Exclude', 'Include'),
      input: area('Project paths', 'src/app.ts\nsrc/lib/index.ts\nsrc/app.css\ntest/app.ts'),
    },
    ({ pattern, dot, input }) => {
      check(
        pattern.length <= 150 && pattern.split('*').length <= 9 && !/[{}()!]/.test(pattern),
        'Simplify the glob to at most eight stars and 150 characters.',
      );
      const match = pico(pattern, {
        dot: dot === 'Include',
        nobrace: true,
        noext: true,
        nonegate: true,
        strictBrackets: true,
        windows: false,
      });
      return rows(input)
        .map((path) => {
          check(path.length <= 500, 'Use paths up to 500 characters.');
          return (match(path) ? 'Match   ' : 'Skip    ') + path;
        })
        .join('\n');
    },
  ),
  define(
    'web',
    'source-map-lookup',
    'Source Map Lookup',
    'javascript stack trace debugging sourcemap',
    'Resolve a generated line and column to an original source position.',
    'Paste a regular v3 source map. Lines start at one and columns at zero. Uses the nearest preceding mapping on the line.',
    {
      lineNo: count('Generated line', 1, 10000000),
      column: count('Column', 8, 10000000, 0),
      map: area(
        'Source map JSON',
        '{"version":3,"sources":["src/main.ts"],"names":["boot"],"mappings":"AAAA,QAIEA"}',
      ),
    },
    ({ lineNo, column, map }) => {
      const obj = object(map);
      check(
        obj.version === 3 &&
          Array.isArray(obj.sources) &&
          typeof obj.mappings === 'string' &&
          /^[A-Za-z0-9+/,;=]*$/.test(obj.mappings),
        'Expected a v3 map with encoded mappings and sources.',
      );
      const pos = originalPositionFor(new TraceMap(map), { line: +lineNo, column: +column });
      return pos.source === null
        ? 'No mapping on this line'
        : pos.source + ':' + pos.line + ':' + pos.column + (pos.name ? '   ' + pos.name : '');
    },
  ),
  define(
    'data',
    'npm-version-skew',
    'npm Duplicate Versions',
    'npm packages lockfile dedupe',
    'Find dependencies installed at multiple versions in a package-lock file.',
    'Use a public package-lock v2 or v3 with packages. Local links and workspace roots without installed versions are skipped.',
    {
      input: area(
        'package-lock.json',
        '{"lockfileVersion":3,"packages":{"node_modules/acme":{"version":"2.0.0"},"node_modules/ui/node_modules/acme":{"version":"1.2.0"}}}',
      ),
    },
    ({ input }) => {
      const { packages, lockfileVersion } = object(input);
      check(
        record(packages) && (lockfileVersion === 2 || lockfileVersion === 3),
        'Provide a v2 or v3 package-lock.',
      );
      const counts = new Map<string, Set<string>>();
      for (const [path, pkg] of Object.entries(packages)) {
        if (!path.includes('node_modules/') || !record(pkg) || typeof pkg.version !== 'string')
          continue;
        const name = typeof pkg.name === 'string' ? pkg.name : path.split('node_modules/').at(-1)!;
        if (!counts.has(name)) counts.set(name, new Set());
        counts.get(name)!.add(pkg.version);
      }
      return (
        [...counts]
          .filter(([, set]) => set.size > 1)
          .map(([name, set]) => name + '   ' + [...set].sort().join(', '))
          .join('\n') || 'No version skew across ' + counts.size + ' packages'
      );
    },
  ),
  define(
    'data',
    'spdx-license-inventory',
    'SPDX License Inventory',
    'sbom packages compliance dependencies',
    'Group SPDX packages by declared license and flag missing declarations.',
    'Use a public SPDX 2.x JSON document or GitHub SBOM wrapper. Expressions stay intact. This inventory does not determine license obligations.',
    {
      input: area(
        'SPDX JSON',
        '{"spdxVersion":"SPDX-2.3","packages":[{"name":"ui","licenseDeclared":"MIT"},{"name":"core","licenseDeclared":"NOASSERTION"}]}',
      ),
    },
    ({ input }) => {
      const root = object(input),
        doc = record(root.sbom) ? root.sbom : root;
      check(
        String(doc.spdxVersion).startsWith('SPDX-2.') &&
          Array.isArray(doc.packages) &&
          doc.packages.length,
        'Use an SPDX 2.x document with packages.',
      );
      const groups = new Map<string, string[]>();
      for (const pkg of doc.packages) {
        check(record(pkg) && typeof pkg.name === 'string', 'Every package needs a name.');
        const v = pkg.licenseDeclared,
          k = typeof v === 'string' && v && !['NONE', 'NOASSERTION'].includes(v) ? v : 'Review';
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k)!.push(pkg.name);
      }
      return [...groups]
        .map(([k, list]) => k + ' (' + list.length + ')   ' + list.sort().join(', '))
        .join('\n');
    },
  ),
  define(
    'web',
    'git-churn',
    'Git Change Summary',
    'git diff numstat churn',
    'Summarize lines added and removed by directory, with binary file counts.',
    'Paste tab-separated git diff --numstat output. Paths are grouped by their first segment. Renames use the displayed path.',
    {
      input: area(
        'Numstat',
        '42\t8\tsrc/app.ts\n12\t5\tsrc/core.ts\n-\t-\tassets/icon.png\n5\t0\tREADME.md',
      ),
    },
    ({ input }) => {
      const groups = new Map<string, { add: number; del: number; binary: number }>();
      for (const row of rows(input, 5000)) {
        const m = /^(?:(\d+)\t(\d+)|-\t-)\t(.+)$/.exec(row);
        check(m, 'Expected tab-separated numstat rows.');
        const path = m[3]!,
          dir = path.includes('/') ? path.split('/')[0]! : '(root)';
        const entry = groups.get(dir) || { add: 0, del: 0, binary: 0 };
        if (m[1]) {
          entry.add += Number(m[1]);
          entry.del += Number(m[2]);
        } else entry.binary++;
        groups.set(dir, entry);
      }
      return [...groups]
        .map(([name, g]) => name + '   +' + g.add + ' / -' + g.del + '   ' + g.binary + ' binary')
        .join('\n');
    },
  ),
  define(
    'text',
    'release-note-grouper',
    'Release Notes from Commits',
    'git conventional commits changelog markdown',
    'Organize commit subjects into Markdown release notes by change type.',
    'Use one Conventional Commit subject per line. An exclamation mark marks a breaking change. Footers are excluded.',
    {
      input: area(
        'Commit subjects',
        'feat(ui): add calendar\nfix: handle blank dates\nrefactor(api)!: require locale\nUpdate docs',
      ),
    },
    ({ input }) => {
      const groups = new Map<string, string[]>();
      for (const subject of rows(input)) {
        const m = /^([\w-]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/.exec(subject);
        const key = m?.[3] ? 'Breaking changes' : m?.[1] || 'Other';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push('- ' + (m ? (m[2] ? '**' + m[2] + '** ' : '') + m[4] : subject));
      }
      return [...groups].map(([k, v]) => '## ' + k + '\n' + v.join('\n')).join('\n\n');
    },
    'md',
  ),
  define(
    'data',
    'lcov-uncovered',
    'LCOV Missing Lines',
    'coverage testing uncovered report',
    'Locate untested lines and see line coverage per source file.',
    'Use LCOV SF and DA records. Repeated line hits across test records are combined. Branches are excluded.',
    {
      input: area('LCOV trace', 'SF:src/app.ts\nDA:1,3\nDA:2,0\nDA:3,0\nend_of_record'),
    },
    ({ input }) => {
      const files = new Map<string, Map<number, boolean>>();
      let file: Map<number, boolean> | undefined;
      for (const row of rows(input, 20000)) {
        if (row.startsWith('SF:')) {
          const path = row.slice(3);
          if (!files.has(path)) files.set(path, new Map());
          file = files.get(path);
        } else if (row.startsWith('DA:')) {
          const m = /^DA:(\d+),(\d+)(?:,.*)?$/.exec(row);
          check(file && m, 'Check DA rows and preceding SF file names.');
          file.set(+m[1]!, file.get(+m[1]!) || Number(m[2]) > 0);
        } else if (row === 'end_of_record') file = undefined;
      }
      check(
        [...files.values()].some((f) => f.size),
        'Include SF and DA records.',
      );
      return [...files]
        .filter(([, f]) => f.size)
        .map(([k, f]) => {
          const missing = [...f].filter(([, hit]) => !hit).map(([n]) => n);
          return (
            k +
            '   ' +
            fmt((100 * (f.size - missing.length)) / f.size) +
            '%   Missing ' +
            (missing.join(', ') || 'none')
          );
        })
        .join('\n');
    },
  ),
  define(
    'web',
    'container-image-reference',
    'Container Image Reference',
    'docker registry image tag digest',
    'Separate Docker image names into registry, repository, tag and digest.',
    'Supports common lowercase repository names and optional SHA-256 digests. Uses Docker Hub defaults. No registry contact.',
    {
      input: area('Image references', 'alpine:3.21\nlocalhost:5000/team/web:rc1\norg/service'),
    },
    ({ input }) =>
      rows(input)
        .map((raw) => {
          const m =
            /^([a-z0-9._/-]+(?::\d+\/[a-z0-9._/-]+)?)(?::([\w.-]{1,128}))?(?:@(sha256:[a-f0-9]{64}))?$/.exec(
              raw,
            );
          check(m, 'Check image syntax and digest length.');
          const parts = m[1]!.split('/');
          const host =
            parts.length > 1 && (/[.:]/.test(parts[0]!) || parts[0] === 'localhost')
              ? parts.shift()!
              : 'docker.io';
          check(
            parts.every((s) => /^[a-z0-9]+(?:[._-]+[a-z0-9]+)*$/.test(s)),
            'Use valid repository segments.',
          );
          if (host === 'docker.io' && parts.length === 1) parts.unshift('library');
          return (
            'Registry   ' +
            host +
            '\nRepository   ' +
            parts.join('/') +
            '\nTag   ' +
            (m[2] || (m[3] ? 'none' : 'latest')) +
            '\nDigest   ' +
            (m[3] || 'none')
          );
        })
        .join('\n\n'),
  ),
  define(
    'web',
    'pod-bin-capacity',
    'Pod Capacity Planner',
    'kubernetes cpu memory replicas',
    'Estimate identical pods per node and identify the limiting resource.',
    'Use allocatable resources after system overhead. Ignores affinity, topology, storage and scheduling rules.',
    {
      cpu: num('Node CPU cores', 4, 0.01),
      ram: num('Node memory (GiB)', 8, 0.01),
      mc: count('Pod CPU (millicores)', 300, 1e6),
      mb: count('Pod memory (MiB)', 700, 1e7),
      replicas: count('Replicas', 25, 1e6),
    },
    ({ cpu, ram, mc, mb, replicas }) => {
      const a = Math.floor((+cpu * 1000) / +mc),
        b = Math.floor((+ram * 1024) / +mb),
        fit = Math.min(a, b);
      return (
        (fit
          ? fit + ' pods per node\nMinimum nodes   ' + Math.ceil(+replicas / fit)
          : 'Pod exceeds node capacity') +
        '\nLimit   ' +
        (a === b ? 'CPU and memory' : a < b ? 'CPU' : 'memory')
      );
    },
  ),
  define(
    'web',
    'sitemap-xml',
    'XML Sitemap Builder',
    'seo urls sitemap google',
    'Create a deduplicated sitemap from same-origin page URLs.',
    'Use one absolute HTTP(S) address per line from a single origin. Fragments are excluded. No pages are fetched.',
    {
      input: area('Page URLs', 'https://example.org/\nhttps://example.org/posts?a=1&b=2'),
    },
    ({ input }) => {
      const urls = new Set(rows(input, 5000).map((s) => wrapUrl(s).href));
      check(
        new Set([...urls].map((s) => new URL(s).origin)).size === 1 &&
          [...urls].every((s) => s.length < 2048),
        'Use a single origin and URLs under 2,048 characters.',
      );
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...[...urls].map(
          (s) =>
            '  <url><loc>' + s.replaceAll('&', '&amp;').replaceAll("'", '&apos;') + '</loc></url>',
        ),
        '</urlset>',
      ].join('\n');
    },
    'xml',
  ),
  define(
    'text',
    'markdown-reference-audit',
    'Markdown Reference Audit',
    'docs links footnotes markdown',
    'Find missing, duplicate and unused reference definitions in Markdown.',
    'Checks explicit [text][label] links, images and collapsed references outside triple-backtick blocks. Inline links and shortcut references are skipped.',
    {
      input: area(
        'Markdown',
        'Read [start][guide] or [help][faq].\n\n[guide]: /start\n[old]: /legacy',
      ),
    },
    ({ input }) => {
      const defs = new Set<string>(),
        uses = new Set<string>(),
        issues: string[] = [];
      let inside = false;
      for (const row of rows(input)) {
        if (row.startsWith('\x60\x60\x60')) {
          inside = !inside;
          continue;
        }
        if (inside) continue;
        const text = row.toLowerCase().replace(/\s+/g, ' ');
        const def = /^\[([^\]]+)\]:\s*\S/.exec(text);
        if (def) {
          if (defs.has(def[1]!)) issues.push('Duplicate ' + def[1]);
          defs.add(def[1]!);
        } else
          for (const m of text.matchAll(/\[([^\[\]]*)\]\[([^\[\]]*)\]/g)) uses.add(m[2] || m[1]!);
      }
      for (const k of uses) if (!defs.has(k)) issues.push('Missing ' + k);
      for (const k of defs) if (!uses.has(k)) issues.push('Unused ' + k);
      return issues.join('\n') || 'No reference issues in ' + uses.size + ' labels';
    },
  ),
  define(
    'web',
    'bundle-budget',
    'Bundle Size Budget',
    'performance assets javascript css',
    'Compare shipped asset sizes to a shared budget and find growth by file.',
    'Use path, previous bytes, current bytes. Keep the compression method consistent. Zero represents an absent asset.',
    {
      limit: num('Budget (KiB)', 150),
      input: area(
        'Asset comparison',
        'main.js, 95000, 120000\nstyle.css, 15000, 13000\nvendor.js, 0, 28000',
      ),
    },
    ({ limit, input }) => {
      const files = rows(input).map((row) => {
        const m = /^(.+),\s*(\d{1,10}),\s*(\d{1,10})$/.exec(row);
        check(m, 'Expected a path followed by two byte counts.');
        return { name: m[1]!, size: +m[3]!, diff: +m[3]! - +m[2]! };
      });
      unique(files.map((f) => f.name));
      const total = sum(files.map((f) => f.size)) / 1024;
      return (
        fmt(total) +
        ' KiB   ' +
        fmt(Math.abs(+limit - total)) +
        ' KiB ' +
        (total > +limit ? 'over' : 'remaining') +
        '\n' +
        files
          .sort((a, b) => b.diff - a.diff)
          .map((f) => f.name + '   ' + (f.diff >= 0 ? '+' : '') + f.diff + ' B')
          .join('\n')
      );
    },
  ),
  define(
    'web',
    'feature-rollout',
    'Feature Rollout Sample',
    'experiment cohort canary flags',
    'Preview stable percentage cohorts for a gradual feature release.',
    'Use synthetic IDs only. The deterministic bucket is for rollout simulation. It provides no security or access control.',
    {
      flag: line('Feature', 'checkout'),
      percent: num('Rollout (%)', 35, 0, 100),
      input: area('Synthetic IDs', 'sample-1\nsample-2\nsample-3\nsample-4\nsample-5'),
    },
    ({ flag, percent, input }) => {
      check(flag.length <= 128, 'Limit the feature name to 128 characters.');
      return unique(rows(input))
        .map((id) => {
          let hash = 0;
          for (const c of flag + '\0' + id) hash = (Math.imul(31, hash) + c.codePointAt(0)!) | 0;
          const bucket = ((Math.imul(hash, 2654435761) >>> 0) / 2 ** 32) * 100;
          return (bucket < +percent ? 'On    ' : 'Off   ') + id + '   ' + bucket.toFixed(3) + '%';
        })
        .join('\n');
    },
  ),
];
