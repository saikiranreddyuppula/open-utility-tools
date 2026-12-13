#!/usr/bin/env bun
/**
 * Emits LLM/agent documentation (llmstxt.org) into public/.
 * No UI — files are fetched by agents at well-known URLs.
 */
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { getToolUsageInfo, PACKAGE_NAME, PACKAGE_VERSION } from '../lib/npm-usage';
import published from '../lib/published-core.json';
import publishedTools from './published-tools.json';
import { TOOL_META } from '../lib/registry/registry.generated';
import { CATEGORIES, CATEGORY_META, type ToolCategory, type ToolMetaStatic } from '../lib/registry/types';
import { GITHUB_URL, SITE_NAME, SITE_URL } from '../lib/seo/site';

const ROOT = join(import.meta.dir, '..');
const PUBLIC = join(ROOT, 'public');
const LLMS_DIR = join(PUBLIC, 'llms');

const NPM_URL = `https://www.npmjs.com/package/${PACKAGE_NAME}`;

function visibleTools(): ToolMetaStatic[] {
  return TOOL_META.filter((tool) => !tool.hidden).sort((a, b) => a.name.localeCompare(b.name));
}

function toolsByCategory(tools: ToolMetaStatic[]): Map<ToolCategory, ToolMetaStatic[]> {
  const grouped = new Map<ToolCategory, ToolMetaStatic[]>();
  for (const id of CATEGORIES) grouped.set(id, []);
  for (const tool of tools) grouped.get(tool.category)?.push(tool);
  return grouped;
}

function toolUrl(slug: string): string {
  return `${SITE_URL}/tools/${slug}/`;
}

function listItem(tool: ToolMetaStatic): string {
  return `- [${tool.name}](${toolUrl(tool.slug)}): ${tool.description}`;
}

function buildLlmsTxt(tools: ToolMetaStatic[], grouped: Map<ToolCategory, ToolMetaStatic[]>): string {
  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${tools.length} free, privacy-first developer utilities that run 100% in the browser. No file uploads or sign-up required. Open source (MIT). npm: ${PACKAGE_NAME}.`,
    '',
    `Catalog v3: install ${PACKAGE_NAME}@${PACKAGE_VERSION}. Only agent entries accept run(slug, input). See agentOperations for schemas and examples. Direct entries use separate functions. Metadata and web-only rows have no mapped execution. Even web-only workflows can have metadataImportPath; use their page URLs. No hosted execution API.`,
    '',
    `- Tool URLs: ${SITE_URL}/tools/{slug}/`,
    `- Category hubs: ${SITE_URL}/categories/{id}/`,
    `- Personal pages (/favorites/, /recent/, /offline/) are client-only and empty to crawlers.`,
    '',
    '## Docs',
    '',
    `- [Full catalog](${SITE_URL}/llms-full.txt): every tool name, slug, and description, grouped by category`,
    `- [JSON catalog](${SITE_URL}/catalog.json): machine-readable list of all tools`,
    `- [Search tools](${SITE_URL}/.well-known/search?q=merge%20pdf) with public keywords in the q parameter.`,
    `- [Agent interfaces](${SITE_URL}/developers.md) and [API catalog](${SITE_URL}/.well-known/api-catalog) for anonymous discovery via MCP and A2A.`,
    `- [Agent skills](${SITE_URL}/.well-known/agent-skills/index.json) for finding and using local utilities.`,
    `- [Developer docs](${SITE_URL}/developers/): install and import ${PACKAGE_NAME}`,
    `- [npm package](${NPM_URL}): typed ESM utilities extracted from this site`,
    `- [Local agent guide](${GITHUB_URL}/blob/main/docs/agents.md): discover, describe, run and handle errors`,
    `- [Source](${GITHUB_URL}): MIT-licensed Next.js static export`,
    '',
    '## Categories',
    '',
  ];

  for (const id of CATEGORIES) {
    const list = grouped.get(id) ?? [];
    const meta = CATEGORY_META[id];
    lines.push(
      `- [${meta.name}](${SITE_URL}/llms/${id}.md): ${list.length} tools — ${meta.description}`,
    );
  }

  lines.push(
    '',
    '## Optional',
    '',
    `- [Home](${SITE_URL}/)`,
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    `- [robots.txt](${SITE_URL}/robots.txt)`,
    '',
  );

  return lines.join('\n');
}

function buildLlmsFull(tools: ToolMetaStatic[], grouped: Map<ToolCategory, ToolMetaStatic[]>): string {
  const lines: string[] = [
    `# ${SITE_NAME} — full catalog`,
    '',
    `> ${tools.length} browser tools. Each URL runs locally; nothing is uploaded.`,
    '',
    `Index: ${SITE_URL}/llms.txt`,
    '',
  ];

  for (const id of CATEGORIES) {
    const list = grouped.get(id) ?? [];
    const meta = CATEGORY_META[id];
    lines.push(`## ${meta.name}`, '');
    lines.push(`${meta.description} (${list.length}). Markdown index: ${SITE_URL}/llms/${id}.md`, '');
    for (const tool of list) lines.push(listItem(tool));
    lines.push('');
  }

  return lines.join('\n');
}

function buildCategoryMarkdown(id: ToolCategory, tools: ToolMetaStatic[]): string {
  const meta = CATEGORY_META[id];
  const lines: string[] = [
    `# ${meta.name}`,
    '',
    `> ${meta.description}`,
    '',
    `${tools.length} tools. Each runs entirely in the browser.`,
    '',
    `Hub: ${SITE_URL}/categories/${id}/`,
    '',
    '## Tools',
    '',
  ];
  for (const tool of tools) lines.push(listItem(tool));
  lines.push('');
  return lines.join('\n');
}

function buildCatalogJson(tools: ToolMetaStatic[]) {
  const metadata = new Set(publishedTools);
  return {
    name: SITE_NAME,
    url: SITE_URL,
    llmsTxt: `${SITE_URL}/llms.txt`,
    llmsFull: `${SITE_URL}/llms-full.txt`,
    schemaVersion: 3,
    agentOperations: published.operations,
    package: PACKAGE_NAME,
    packageVersion: PACKAGE_VERSION,
    privacy: 'client-side-only',
    license: 'MIT',
    toolCount: tools.length,
    categories: CATEGORIES.map((id) => ({
      id,
      name: CATEGORY_META[id].name,
      description: CATEGORY_META[id].description,
      url: `${SITE_URL}/categories/${id}/`,
      markdown: `${SITE_URL}/llms/${id}.md`,
      toolCount: tools.filter((tool) => tool.category === id).length,
    })),
    tools: tools.map((tool) => {
      const key = tool.category + '/' + tool.slug;
      const packaged = metadata.has(key);
      const usage = packaged ? getToolUsageInfo(tool) : null;
      return {
        id: tool.id,
        name: tool.name,
        slug: tool.slug,
        description: tool.description,
        category: tool.category,
        url: toolUrl(tool.slug),
        tags: tool.tags,
        keywords: tool.keywords,
        websiteOnly: Boolean(tool.websiteOnly),
        capability: usage?.capability ?? (packaged && !tool.websiteOnly ? 'metadata' : 'web-only'),
        runtime: usage?.runtime ?? 'website',
        metadataImportPath: packaged ? PACKAGE_NAME + '/tools/' + key : null,
        packageImportPath: usage?.importPath ?? null,
        packageExport: usage?.importName ?? null,
      };
    }),
  };
}

async function writeSkillIndex() {
  const dir = join(PUBLIC, '.well-known', 'agent-skills');
  const skills = [];
  for (const name of (await readdir(dir)).sort()) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) continue;
    const bytes = await readFile(join(dir, name, 'SKILL.md'));
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(bytes.toString())?.[1];
    if (!frontmatter) throw new Error(`Missing skill metadata for ${name}`);
    const metadata = Bun.YAML.parse(frontmatter) as { name: string; description: string };
    if (metadata.name !== name || !metadata.description) throw new Error(`Invalid skill metadata for ${name}`);
    skills.push({
      name, type: 'skill-md', description: metadata.description,
      url: `${SITE_URL}/.well-known/agent-skills/${name}/SKILL.md`,
      digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex'),
    });
  }
  const index = { $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json', skills };
  await writeFile(join(dir, 'index.json'), JSON.stringify(index, null, 2) + '\n');
}

async function main() {
  const tools = visibleTools();
  const grouped = toolsByCategory(tools);

  await mkdir(LLMS_DIR, { recursive: true });
  await writeSkillIndex();
  await writeFile(join(PUBLIC, 'llms.txt'), buildLlmsTxt(tools, grouped));
  await writeFile(join(PUBLIC, 'llms-full.txt'), buildLlmsFull(tools, grouped));
  await writeFile(join(PUBLIC, 'catalog.json'), JSON.stringify(buildCatalogJson(tools)));

  for (const id of CATEGORIES) {
    await writeFile(join(LLMS_DIR, `${id}.md`), buildCategoryMarkdown(id, grouped.get(id) ?? []));
  }

  console.log(`✓ gen-llms: ${tools.length} tool(s) → public/llms.txt, public/llms-full.txt, public/catalog.json, public/llms/*.md`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error('✗ gen-llms failed:', message);
  process.exit(1);
});
