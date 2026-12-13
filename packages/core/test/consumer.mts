import { discover, describe, run, type AgentResult } from '@open-utility-tools/core/agent';
import { getToolBySlug } from '@open-utility-tools/core/tools';
import { addBusinessDays } from '@open-utility-tools/core/time/add-business-days';
import { tool } from '@open-utility-tools/core/tools/data/json-formatter';

const result: AgentResult = run('roman-numerals', { value: 42 });
if (result.ok) {
  const value: string | boolean = result.value;
  console.log(value);
} else {
  const code: 'INVALID_INPUT' | 'UNKNOWN_TOOL' | 'UNSUPPORTED_TOOL' = result.code;
  console.log(code);
}
const date: string = addBusinessDays('2026-06-01', 10).date;
const description = describe(tool.slug);
if (description?.capability === 'agent') console.log(description.inputSchema);
console.log(date, discover().length, getToolBySlug('case-converter')?.webPath);
