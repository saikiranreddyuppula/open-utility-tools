import { searchTools, type SearchableTool } from './search';
import { SITE_URL } from './seo/site';

export const querySchema = {
  type: 'object', additionalProperties: false, required: ['query'],
  properties: { query: { type: 'string', minLength: 1, maxLength: 128, description: 'Keywords such as merge PDF' } },
};
export const slugSchema = {
  type: 'object', additionalProperties: false, required: ['slug'],
  properties: { slug: { type: 'string', pattern: '^[a-z0-9-]+$', maxLength: 128, description: 'Exact catalog slug' } },
};

export const catalogTools = [
  { name: 'search_tools', description: 'Find up to ten Open Utility Tools by keyword.', inputSchema: querySchema },
  { name: 'get_tool', description: 'Look up a public utility by its exact slug.', inputSchema: slugSchema },
];

export function readField(input: unknown, key: 'query' | 'slug'): string {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).length !== 1 || !Object.hasOwn(input, key)) {
    throw new Error(`Provide only ${key}.`);
  }
  const value = (input as Record<string, unknown>)[key];
  if (typeof value !== 'string' || !value.trim() || value.length > 128 ||
      (key === 'slug' && !/^[a-z0-9-]+$/.test(value))) {
    throw new Error(`Invalid ${key}. Use 1 to 128 characters.`);
  }
  return value.trim();
}

function describe({ slug, name, description, category, tags }: SearchableTool) {
  return { slug, name, description, category, tags, url: `${SITE_URL}/tools/${slug}/` };
}

// Use the same public fields and ranking on the Worker and in the browser.
// No form inputs, history, favorites or user files are available here.
export function lookup(tools: SearchableTool[], name: string, input: unknown) {
  if (name === 'search_tools') {
    return searchTools(tools, readField(input, 'query'), 10).map(describe);
  }
  if (name !== 'get_tool') throw new Error('Unknown catalog tool.');
  const slug = readField(input, 'slug');
  const tool = tools.find(t => t.slug === slug);
  if (!tool) throw new Error('Unknown utility slug.');
  return [describe(tool)];
}
