import type { ToolMetaStatic } from './registry/types';

export type SearchableTool = Pick<ToolMetaStatic, 'name' | 'slug' | 'description' | 'tags' | 'keywords'> & {
  category: string;
};

const aliases: Record<string, string[]> = {
  'merge-csv-files': ['combine csv', 'append csv', 'stack csv files'],
  'text-file-to-utf8': [
    'file encoding converter', 'utf16 to utf8', 'utf-16 to utf-8', 'utf-16le to utf-8',
    'utf-16be to utf-8', 'windows-1252 to utf-8', 'text file to utf8',
  ],
  'jwt-decoder': ['jwt'],
  'uuid-generator': ['uuid'],
  'base64-text': ['base64'],
  'image-converter': ['jpg to png', 'png to jpg', 'jpeg to png', 'convert png', 'webp to jpg'],
  'polynomial-evaluator': ['horner calculator', 'polynomial calculator'],
  'merge-pdf': ['combine pdf', 'join pdf'],
  'image-threshold-bw': ['black and white image', 'threshold image'],
  'json-formatter': ['prettify json', 'pretty print json'],
  'crypto-sha3-keccak-hash': ['sha3', 'sha 3'],
  'number-lines': ['line numbers', 'number lines'],
  'web-dotenv-to-json': ['dotenv to json', 'env to json'],
  'asyncapi-validator-preview': ['async api validator'],
};

function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function indexTool(tool: SearchableTool) {
  const names = [tool.name, tool.slug, ...(aliases[tool.slug] ?? [])].map(normalize);
  const fields = [
    names.join(' '),
    [...tool.keywords, ...tool.tags].join(' '),
    tool.description,
    tool.category,
  ];
  return { names, words: fields.map((s) => normalize(s).split(' ')) };
}
const cache = new WeakMap<SearchableTool, ReturnType<typeof indexTool>>();

function rank(tool: SearchableTool, q: string, tokens: string[]) {
  let index = cache.get(tool);
  if (!index) {
    index = indexTool(tool);
    cache.set(tool, index);
  }
  if (index.names.includes(q)) return 100;
  // Require every word. Preserve conversion direction for "X to Y" requests.
  const parts = q.split(' to ');
  if (
    parts.length === 2 &&
    !index.names.some((name) => {
      const at = name.indexOf(' to ');
      return (
        at >= 0 && name.slice(0, at).includes(parts[0]!) && name.slice(at + 4).includes(parts[1]!)
      );
    })
  )
    return 0;
  let total = 0;
  for (const token of tokens) {
    let best = 0;
    for (const [i, words] of index.words.entries()) {
      const weight = [10, 7, 3, 2][i]!;
      if (words.includes(token)) best = Math.max(best, weight);
      else if (token.length >= 2 && words.some((word) => word.startsWith(token)))
        best = Math.max(best, weight * 0.7);
    }
    if (!best) return 0;
    total += best;
  }
  return (
    total / tokens.length +
    (index.names.some((name) => name.startsWith(q))
      ? 10
      : index.names.some((name) => name.includes(q))
        ? 5
        : 0)
  );
}

export function searchTools<T extends SearchableTool>(tools: T[], query: string, limit = 50): T[] {
  if (!query.trim()) return tools;
  const q = normalize(query);
  if (!q) return [];
  const tokens = q.split(' ');
  return tools
    .map((tool) => ({ tool, score: rank(tool, q, tokens) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
    .slice(0, limit)
    .map((r) => r.tool);
}
