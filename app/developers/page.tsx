import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Code2,
  Copy,
  FileCode2,
  Package,
  Plug,
  ShieldCheck,
  Terminal,
} from 'lucide-react';

import { CopyButton } from '@/components/tools/copy-button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { HOME_OG_IMAGE, OG_HEIGHT, OG_WIDTH, SITE_NAME, SITE_URL, X_HANDLE } from '@/lib/seo/site';

import { PACKAGE_NAME, PACKAGE_VERSION } from '@/lib/npm-usage';
import { McpExample } from './mcp-example';

const MCP_URL = `${SITE_URL}/mcp`;
const NPM_URL = 'https://www.npmjs.com/package/@open-utility-tools/core';
const GITHUB_URL = 'https://github.com/saikiranreddyuppula/open-utility-tools';
const RELEASE_URL = `${GITHUB_URL}/releases/tag/core-v${PACKAGE_VERSION}`;

const installCommand = `npm install ${PACKAGE_NAME}@${PACKAGE_VERSION}`;

const importExample = `import { addBusinessDays } from '@open-utility-tools/core/time/add-business-days';
import { evaluateExpression } from '@open-utility-tools/core/math';

const due = addBusinessDays('2026-06-01', 10).date;
console.log(due); // 2026-06-15
console.log(evaluateExpression('2 * (12 + 8)')); // 40`;

const namespaceExample = `import { text, math, color } from '@open-utility-tools/core';

const slug = text.cases.kebab('Open Utility Tools');
const total = math.evaluateExpression('2 * (12 + 8)');
const ink = color.parseColor('#111827');
const paper = color.parseColor('#ffffff');
if (ink && paper) console.log(color.contrastRatio(ink, paper).toFixed(2)); // 17.74`;

const agentExample = `import { discover, describe, run } from '@open-utility-tools/core/agent';

console.log(discover('roman').map(t => t.slug)); // ['roman-numerals']
console.log(describe('roman-numerals')?.capability); // agent
const result = run('roman-numerals', { value: 42 });
if (result.ok) console.log(result.value); // XLII
else console.warn(result.code, result.message);`;

const publishExample = `# Prepare an npm version PR
bun run version:packages
# After merge, verify on main without publishing
gh workflow run publish-core.yml --ref main -f mode=dry-run`;

const libraries = [
  {
    name: 'Python',
    requirements: 'Python 3.9+',
    status: 'PyPI 0.3.0',
    note: 'Run in a Python virtual environment.',
    install: 'python3 -m pip install open-utility-tools==0.3.0',
    example: `import open_utility_tools as utility

print(utility.to_roman(42))  # XLII
print(utility.run("leap-year-checker", {"year": 2000})["value"])  # True`,
  },
  {
    name: 'Rust',
    requirements: 'Stable Rust and Cargo',
    status: 'GitHub source only',
    note: 'Publishing to crates.io is paused. Run this command in your Cargo project.',
    install: 'cargo add --git https://github.com/saikiranreddyuppula/open-utility-tools.git --rev 30e669857e1fe2f1e247fe39410161ecf2814eb1 open-utility-tools',
    example: `use open_utility_tools::{json, run, to_roman};

fn main() -> open_utility_tools::Result<()> {
    println!("{}", to_roman(42)?); // XLII
    println!("{}", run("leap-year-checker", json!({"year": 2000}))?["value"]); // true
    Ok(())
}`,
  },
  {
    name: 'Java',
    requirements: 'Java 17+ and Maven',
    status: 'Maven Central 0.3.0',
    note: 'Add this dependency to the dependencies section of your pom.xml. Node.js 20+ must be on PATH at runtime.',
    install: `<dependency>
  <groupId>io.github.saikiranreddyuppula</groupId>
  <artifactId>open-utility-tools</artifactId>
  <version>0.3.0</version>
</dependency>`,
    example: `import io.github.saikiranreddyuppula.utility.Utility;
import java.util.Map;

class Example {
    public static void main(String[] args) {
        System.out.println(Utility.toRoman(42)); // XLII
        System.out.println(Utility.run("leap-year-checker", Map.of("year", 2000)).get("value")); // true
    }
}`,
  },
  {
    name: 'Go',
    requirements: 'Go 1.21+',
    status: 'Tagged module',
    note: 'From your Go module directory.',
    install: 'go get github.com/saikiranreddyuppula/open-utility-tools/packages/go@v0.3.0',
    example: `package main

import (
    "fmt"
    utility "github.com/saikiranreddyuppula/open-utility-tools/packages/go"
)

func main() {
    value, err := utility.ToRoman(42)
    if err != nil { panic(err) }
    fmt.Println(value) // XLII
    result, err := utility.Run("leap-year-checker", utility.Object{"year": 2000})
    if err != nil || !result.OK { panic("operation failed") }
    fmt.Println(result.Value) // true
}`,
  },
];

const sections = [
  { id: 'install', label: 'Install' },
  { id: 'libraries', label: 'Language libraries' },
  { id: 'mcp', label: 'Try MCP' },
  { id: 'agents', label: 'Local agents' },
  { id: 'imports', label: 'Imports' },
  { id: 'runtime', label: 'Runtime' },
  { id: 'exports', label: 'Exports' },
  { id: 'release', label: 'Release workflow' },
] as const;

const exportGroups = [
  { importPath: PACKAGE_NAME + '/agent', contents: 'Local discovery, schemas and five bounded operations.' },
  { importPath: PACKAGE_NAME + '/tools', contents: 'Static catalog and lookup by slug, ID or category and slug.' },
  { importPath: PACKAGE_NAME + '/tools/data/json-formatter', contents: 'Example metadata module. The tool export is a record, not a function.' },
  { importPath: PACKAGE_NAME + '/developer-tools', contents: 'Separate async runner for 70 developer workflows with string fields.' },
  {
    importPath: PACKAGE_NAME,
    contents: 'Namespace exports for selected utility groups.',
  },
  {
    importPath: `${PACKAGE_NAME}/text`,
    contents: 'Case conversion, line tools, diff helpers, markdown, and morse utilities.',
  },
  {
    importPath: `${PACKAGE_NAME}/math`,
    contents: 'Safe expression evaluation, numbers, statistics, roman numerals, and units.',
  },
  {
    importPath: `${PACKAGE_NAME}/color`,
    contents: 'Color conversion, luminance, and WCAG contrast helpers.',
  },
  {
    importPath: `${PACKAGE_NAME}/data`,
    contents: 'CSV, JSON, YAML, and TypeScript-shape conversion helpers.',
  },
  {
    importPath: `${PACKAGE_NAME}/time`,
    contents: 'Cron parsing, explanations and upcoming runs.',
  },
  {
    importPath: `${PACKAGE_NAME}/time/*`,
    contents: 'Per-tool time imports such as add-business-days, cron-parser, and week-number.',
  },
  {
    importPath: `${PACKAGE_NAME}/image`,
    contents: 'WASM-backed raster image convert and probe APIs.',
  },
  {
    importPath: `${PACKAGE_NAME}/image/convert`,
    contents: 'Single-tool image conversion import with types.',
  },
  {
    importPath: `${PACKAGE_NAME}/image/probe`,
    contents: 'Single-tool image metadata probing import with types.',
  },
  {
    importPath: `${PACKAGE_NAME}/web`,
    contents: 'HTTP status and MIME reference data.',
  },
  {
    importPath: `${PACKAGE_NAME}/generators`,
    contents: 'UUID, ULID, nanoid, passwords, fake data, lorem ipsum, and gitignore templates.',
  },
  {
    importPath: `${PACKAGE_NAME}/crypto`,
    contents: 'WebCrypto-backed JWT, HOTP, base32, and base64url helpers.',
  },
] as const;

const runtimeFacts = [
  'ES modules with TypeScript declarations',
  'Node 20 or newer',
  'Browser, Node, and Bun compatible',
  'Zero runtime npm dependencies',
  'Separate JSON catalog for website metadata',
  'Pure utilities first, WASM-backed image tools where needed',
] as const;

export const metadata: Metadata = {
  title: 'Developer Docs',
  description:
    'Search the Open Utility Tools catalog with MCP or install a local library for JavaScript, TypeScript, Python, Rust, Java or Go.',
  alternates: { canonical: '/developers/' },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_US',
    url: '/developers/',
    title: 'Developer Docs',
    description:
      'Use @open-utility-tools/core in apps, workers, scripts, and build pipelines.',
    images: [
      {
        url: HOME_OG_IMAGE,
        width: OG_WIDTH,
        height: OG_HEIGHT,
        type: 'image/png',
        alt: `${SITE_NAME} developer docs`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: X_HANDLE,
    creator: X_HANDLE,
    title: 'Developer Docs',
    description: `Install and use ${PACKAGE_NAME}.`,
    images: [HOME_OG_IMAGE],
  },
};

export default function DevelopersPage() {
  return (
    <>
      <section className="border-b bg-muted/25">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-md border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground">
                <Package className="size-3.5" />
                {PACKAGE_NAME}
                <span className="font-mono text-foreground">v{PACKAGE_VERSION}</span>
              </span>
              <h1 className="mt-5 text-3xl font-semibold text-foreground sm:text-4xl">
                Developer docs
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
                <a className="underline" href="#mcp">Try MCP</a> to search the{' '}
                <a href="/catalog.json" className="underline">tool catalog</a> from your AI assistant.
                To run utilities in your own code, <a className="underline" href="#install">install a library</a>.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <a href={NPM_URL} target="_blank" rel="noreferrer">
                  <Package className="size-4" />
                  npm package
                  <ArrowUpRight className="size-3.5" />
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href={RELEASE_URL} target="_blank" rel="noreferrer">
                  <Code2 className="size-4" />
                  v{PACKAGE_VERSION} release
                  <ArrowUpRight className="size-3.5" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-5">
            <nav aria-label="Developer docs sections" className="space-y-1">
              <p className="px-2 pb-1 text-xs font-semibold uppercase text-muted-foreground">
                On this page
              </p>
              {sections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="block rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
                >
                  {section.label}
                </a>
              ))}
            </nav>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs font-medium text-foreground">Package</p>
              <p className="mt-1 font-mono text-xs text-muted-foreground">{PACKAGE_NAME}</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" asChild>
                  <a href={NPM_URL} target="_blank" rel="noreferrer">
                    npm
                  </a>
                </Button>
                <Button size="sm" variant="ghost" asChild>
                  <a href={GITHUB_URL} target="_blank" rel="noreferrer">
                    GitHub
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </aside>

        <div className="min-w-0 space-y-10">
          <section id="install" className="scroll-mt-20">
            <SectionHeader
              icon={<Terminal className="size-4" />}
              title="Install a library"
              description={
                <>
                  For JavaScript and TypeScript, run this command in your project directory.{' '}
                  <a className="underline" href="#libraries">See Python, Rust, Java and Go instructions.</a>
                </>
              }
            />
            <CodeBlock code={installCommand} language="sh" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {runtimeFacts.map((fact) => (
                <div key={fact} className="flex items-center gap-2 rounded-lg border bg-card p-3 text-sm">
                  <CheckCircle2 className="size-4 shrink-0 text-success" />
                  <span>{fact}</span>
                </div>
              ))}
            </div>
          </section>

          <section id="libraries" className="scroll-mt-20">
            <SectionHeader
              icon={<Boxes className="size-4" />}
              title="Language libraries"
              description="All four bindings require Node.js 20+ on PATH. They bundle core 0.3.0 and its image WASM. Each call starts a local process, with no npm setup or hosted service."
            />
            <Tabs defaultValue="Python" className="min-w-0 gap-4">
              <TabsList aria-label="Programming language" className="grid h-10 w-full grid-cols-4 sm:max-w-sm">
                {libraries.map(({ name }) => (
                  <TabsTrigger className="h-9" key={name} value={name}>{name}</TabsTrigger>
                ))}
              </TabsList>
              {libraries.map(({ name, status, requirements, note, install, example }) => (
                <TabsContent key={name} value={name} className="min-w-0 space-y-3">
                  <h3 className="text-sm font-semibold">{requirements} · {status}</h3>
                  <p className="text-sm leading-6 text-muted-foreground">
                    {note}{' '}
                    {name === 'Python' && (
                      <><a className="underline" href="https://pypi.org/project/open-utility-tools/0.3.0/">PyPI package</a>{' · '}</>
                    )}
                    {name === 'Java' && (
                      <><a className="underline" href="https://central.sonatype.com/artifact/io.github.saikiranreddyuppula/open-utility-tools/0.3.0">Maven Central</a>{' · '}</>
                    )}
                    <a className="underline" href={GITHUB_URL + '/tree/main/packages/' + name.toLowerCase()}>
                      {name} source
                    </a>
                  </p>
                  <CodeBlock code={install} language={name === 'Java' ? 'xml' : 'sh'} />
                  <CodeBlock code={example} language={name} />
                </TabsContent>
              ))}
            </Tabs>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              Five agent operations, selected direct functions and 22 developer workflows are supported.
              Check the binding index before dispatching. Catalog records alone do not imply execution.{' '}
              <a className="underline" href={GITHUB_URL + '/blob/main/docs/libraries.md'}>
                Installation and compatibility guide
              </a>
            </p>
          </section>

          <section id="mcp" className="scroll-mt-20">
            <SectionHeader
              icon={<Plug className="size-4" />}
              title="Try MCP"
              description="Use the Model Context Protocol (MCP) to find utilities from your AI assistant. Searches use public keywords. Files stay on your device."
            />
            <McpExample />
            <h3 className="mt-5 text-sm font-semibold">Connect your assistant</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Add a remote MCP server in your assistant’s settings. Choose <strong>Streamable HTTP</strong> and
              paste this URL. Leave authentication off.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3">
              <code className="min-w-0 break-all text-xs sm:text-sm">{MCP_URL}</code>
              <CopyButton value={MCP_URL} label="Copy URL" variant="outline" />
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Ask “Find a tool to merge PDFs.” Your assistant can search by keyword with{' '}
              <code>search_tools</code> or look up a slug like <code>merge-pdf</code> with <code>get_tool</code>.
              The server accepts POST requests. Opening the URL in a browser sends GET and returns HTTP 405.{' '}
              <a className="underline" href="/developers.md">Protocol examples</a>
            </p>
          </section>

          <section id="agents" className="scroll-mt-20">
            <SectionHeader
              icon={<Terminal className="size-4" />}
              title="Local agents"
              description="Only agent entries support run. Discovery returns input and output schemas, examples and limits. All five operations run locally without a service key."
            />
            <CodeBlock code={agentExample} language="ts" />
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              Direct entries use their own function signatures. Metadata entries describe a page without
              a mapped compute function. Web-only workflows require the browser, even when a metadata module exists.
              For errors, check the slug, capability and input schema in the{' '}
              <a className="underline" href={GITHUB_URL + '/blob/main/docs/agents.md'}>agent guide</a>.
            </p>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              Agents can search the public catalog over MCP or A2A without an account.
              Send only search terms or tool slugs. Keep files and tool inputs on your device.
              See the <a className="underline" href="/developers.md">discovery guide</a> and{' '}
              <a className="underline" href="/openapi.json">OpenAPI description</a>.
            </p>
          </section>

          <section id="imports" className="scroll-mt-20">
            <SectionHeader
              icon={<FileCode2 className="size-4" />}
              title="Imports"
              description="Prefer per-tool subpaths for the smallest import surface. Category and root namespace imports are available when they fit your app better."
            />
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 text-sm font-semibold">Per-tool and category imports</h3>
                <CodeBlock code={importExample} language="ts" />
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold">Root namespace imports</h3>
                <CodeBlock code={namespaceExample} language="ts" />
              </div>
            </div>
          </section>

          <section id="runtime" className="scroll-mt-20">
            <SectionHeader
              icon={<ShieldCheck className="size-4" />}
              title="Runtime contract"
              description="The core package has no React or DOM dependency. Browser APIs are used only where they are part of the runtime contract."
            />
            <div className="grid gap-4 md:grid-cols-3">
              <RuntimeCard
                title="Pure TypeScript"
                body="Text, math, color, data, time, web, generators, and crypto helpers are plain ESM modules."
              />
              <RuntimeCard
                title="WebCrypto"
                body="Crypto and secure generator APIs expect globalThis.crypto, which is available in modern browsers, Node 20+, and Bun."
              />
              <RuntimeCard
                title="WASM image tools"
                body="Image conversion and probing use the bundled imaging WASM package and return Uint8Array values."
              />
            </div>
          </section>

          <section id="exports" className="scroll-mt-20">
            <SectionHeader
              icon={<Boxes className="size-4" />}
              title="Subpath exports"
              description="Published ESM paths for selected utilities. Catalog modules are metadata, not a hosted processing API."
            />
            <div className="overflow-hidden rounded-lg border">
              <div className="hidden sm:grid grid-cols-[minmax(12rem,0.9fr)_minmax(16rem,1.2fr)] border-b bg-muted/40 px-4 py-2 text-xs font-semibold uppercase text-muted-foreground">
                <span>Import path</span>
                <span>Contents</span>
              </div>
              {exportGroups.map((group) => (
                <div
                  key={group.importPath}
                  className="grid grid-cols-1 gap-2 border-b px-4 py-3 last:border-b-0 sm:grid-cols-[minmax(12rem,0.9fr)_minmax(16rem,1.2fr)]"
                >
                  <code className="min-w-0 break-words rounded-sm bg-muted px-1.5 py-0.5 font-mono text-xs">
                    {group.importPath}
                  </code>
                  <p className="text-sm text-muted-foreground">{group.contents}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="release" className="scroll-mt-20">
            <SectionHeader
              icon={<Copy className="size-4" />}
              title="Release workflow"
              description="New releases of the Node.js-dependent bindings are paused. The npm package uses GitHub Actions and trusted publishing."
            />
            <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div className="rounded-lg border bg-card p-4">
                <h3 className="text-sm font-semibold">Current npm release</h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Version</dt>
                    <dd className="font-mono">{PACKAGE_VERSION}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Tag</dt>
                    <dd className="font-mono">core-v{PACKAGE_VERSION}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Access</dt>
                    <dd>public</dd>
                  </div>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" asChild>
                    <a href={NPM_URL} target="_blank" rel="noreferrer">
                      npm
                      <ArrowUpRight className="size-3.5" />
                    </a>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <a href={RELEASE_URL} target="_blank" rel="noreferrer">
                      release
                      <ArrowUpRight className="size-3.5" />
                    </a>
                  </Button>
                </div>
              </div>
              <div className="min-w-0 space-y-3">
                <CodeBlock code={publishExample} language="sh" />
                <a className="text-sm underline" href={GITHUB_URL + '/blob/main/docs/libraries.md#github-actions-only'}>
                  Maintainer release guide
                </a>
              </div>
            </div>
          </section>

          <section className="rounded-lg border bg-muted/30 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Looking for the tools UI?</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Browse the full website, including tools without a package equivalent.
                </p>
              </div>
              <Button variant="outline" asChild>
                <Link href="/">
                  Browse tools
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </Button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

function SectionHeader({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: ReactNode;
}) {
  return (
    <div className="mb-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
        <span className="flex size-7 items-center justify-center rounded-md bg-primary/10">{icon}</span>
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

function RuntimeCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
    </div>
  );
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="flex items-center justify-between border-b bg-muted/40 px-3 py-1 font-mono text-2xs uppercase text-muted-foreground">
        {language}
        <CopyButton size="icon-sm" label={`Copy ${language} example`} value={code} />
      </div>
      <pre tabIndex={0} className="overflow-x-auto whitespace-pre-wrap break-words p-4 text-xs leading-6">
        <code>{code}</code>
      </pre>
    </div>
  );
}
