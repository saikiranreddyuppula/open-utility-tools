import modules from 'binding:modules';
import { b64url, base32Decode } from '@open-utility-tools/core/crypto';
import * as images from '@open-utility-tools/core/image';
import { getDeveloperToolDefinition, runDeveloperTool } from '@open-utility-tools/core/developer-tools';
import site from 'binding:capabilities';

const specialists = new Set([
  'soap-envelope-builder', 'soap-fault-parser', 'soap-action-header-builder',
  'wsdl-operation-explorer', 'wsdl-to-sample-soap', 'openapi-validator-linter',
  'openapi-breaking-change-diff', 'openapi-schema-example-generator', 'asyncapi-validator-preview',
  'cloudevents-validator', 'webhook-retry-schedule-calculator', 'graphql-variables-validator',
  'grpc-proto-viewer', 'protobuf-binary-decoder', 'protobuf-json-converter', 'mqtt-topic-matcher',
  'kafka-message-header-viewer', 'avro-schema-validator', 'avro-schema-evolution-checker',
  'json-schema-compatibility-diff', 'server-sent-events-event-parser', 'subresource-integrity-generator',
]);
const { agent, tools } = modules;
const methods = new Map();
for (const [path, mod] of Object.entries({
  ...modules, crypto: { b64url, base32Decode }, 'text/cases': modules.text.cases, image: images,
  'image/convert': { convert: images.convert }, 'image/probe': { probe: images.probe },
})) {
  for (const [name, value] of Object.entries(mod)) {
    if (name === 'generatePassword' || name === 'generatePassphrase') continue;
    if (typeof value === 'function') methods.set(path + '#' + name, value);
  }
}
const references = new Map([
  ['web#HTTP_STATUSES', modules.web.HTTP_STATUSES], ['web#MIME_TYPES', modules.web.MIME_TYPES],
  ['math#UNIT_CATEGORIES', modules.math.UNIT_CATEGORIES], ['text#CASE_LABELS', modules.text.CASE_LABELS],
  ['generators#GITIGNORE_TEMPLATES', modules.generators.GITIGNORE_TEMPLATES],
  ['generators#FAKE_FIELDS', modules.generators.FAKE_FIELDS], ['tools#TOOL_CATEGORIES', tools.TOOL_CATEGORIES],
]);

function catalog() {
  const web = new Map(site.map(t => [t.slug, t]));
  return tools.TOOL_CATALOG.map(tool => {
    const row = web.get(tool.slug);
    const capability = row.capability;
    const specialist = row.packageExport === 'runDeveloperTool';
    const binding = specialist ? (specialists.has(tool.slug) ? 'developer' : 'unsupported') : capability;
    return { ...tool, capability, binding, packageExport: row.packageExport };
  });
}

function argument(value) {
  if (Array.isArray(value)) return value.map(argument);
  if (!value || typeof value !== 'object') return value;
  if (Object.keys(value).length === 1) {
    if (typeof value.$date === 'string') return new Date(value.$date);
    if (typeof value.$bytes === 'string') return new Uint8Array(Buffer.from(value.$bytes, 'base64'));
    if (value.$undefined === true) return undefined;
    if (typeof value.$bigint === 'string') return BigInt(value.$bigint);
  }
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, argument(v)]));
}

async function dispatch({ op, args = [] }) {
  switch (op) {
    case 'discover': return agent.discover(...args);
    case 'describe': return agent.describe(...args);
    case 'run': return agent.run(...args);
    case 'catalog': return catalog();
    case 'exports': return { methods: [...methods.keys()].sort(), references: [...references.keys()], specialists: [...specialists] };
    case 'developer': {
      const [slug, values = {}] = args;
      if (!specialists.has(slug)) throw new RangeError('Unsupported developer workflow');
      return runDeveloperTool(slug, values);
    }
    case 'definition':
      if (!specialists.has(args[0])) throw new RangeError('Unsupported developer workflow');
      return getDeveloperToolDefinition(args[0]);
    case 'call': {
      const [path, name, ...params] = args;
      const key = path + '#' + name;
      if (references.has(key) && !params.length) return references.get(key);
      if (!methods.has(key)) throw new RangeError('Unsupported module or export');
      return methods.get(key)(...params.map(argument));
    }
    default: throw new RangeError('Unsupported operation');
  }
}

function encode(key, value) {
  if (value instanceof Uint8Array) return { $bytes: Buffer.from(value).toString('base64') };
  if (typeof value === 'bigint') return { $bigint: String(value) };
  if (value instanceof Set) return [...value];
  if (value instanceof Map) return Object.fromEntries(value);
  return value;
}

export async function execute(payload) {
  try {
    const value = await dispatch(JSON.parse(payload));
    return JSON.stringify({ value: value ?? null }, encode);
  } catch (error) {
    return JSON.stringify({ error: { name: error.name, message: error.message } });
  }
}
