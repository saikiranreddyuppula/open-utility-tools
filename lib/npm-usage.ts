import type { ToolMetaStatic } from '@/lib/registry';

import published from './published-core.json';

export const PACKAGE_VERSION = published.version;
export const PACKAGE_NAME = '@open-utility-tools/core';

const TIME_PRIMARY_EXPORTS: Record<string, string> = {
  'add-business-days': 'addBusinessDays',
  'age-calculator': 'calculateAge',
  'age-on-other-planets': 'agesFromEarthYears',
  'birthday-milestone-finder': 'findBirthdayMilestones',
  'business-days-calculator': 'countBusinessDays',
  'chinese-zodiac-sign': 'chineseZodiacSign',
  'countdown-timer-builder': 'buildCountdownSnapshot',
  'cron-builder': 'buildCronExpression',
  'cron-field-expander': 'expandCron',
  'cron-next-runs-preview': 'cronNextRuns',
  'cron-parser': 'parseCron',
  'date-add-subtract': 'dateAddSubtract',
  'date-difference': 'dateDifference',
  'date-format-converter': 'parseDateInput',
  'date-format-playground': 'formatDatePlayground',
  'date-format-token-reference': 'searchDateFormatTokens',
  'date-range-splitter': 'splitDateRange',
  'day-of-year': 'dateToDayOfYear',
  'day-percentage-elapsed': 'dayPercentageElapsed',
  'days-between-units': 'daysBetweenUnits',
  'days-until': 'daysUntil',
  'decimal-time-converter': 'standardToDecimal',
  'duration-humanizer': 'humanizeDuration',
  'duration-parser': 'parseDuration',
  'epoch-precision-converter': 'convertEpochPrecision',
  'fixed-offset-timezone-math': 'convertFixedOffset',
  'iso-8601-parser': 'parseIso8601',
  'iso-duration-parser': 'parseIsoDuration',
  'iso-week-date-converter': 'dateToIsoWeekDate',
  'julian-day-number': 'gregorianToJulian',
  'leap-year-checker': 'checkLeapYear',
  'moon-phase-calculator': 'calculateMoonPhase',
  'next-weekday-occurrence': 'nextWeekdayOccurrence',
  'nth-weekday-of-month': 'nthWeekdayOfMonth',
  'ordinal-date-converter': 'dateToOrdinal',
  'quarter-of-date': 'quarterOfDate',
  'recurring-event-dates': 'generateRecurringDates',
  'relative-time-formatter': 'formatRelativeTime',
  'stardate-converter': 'dateToStardate',
  'strftime-playground': 'formatStrftime',
  'swatch-internet-time': 'timeToBeats',
  'time-12-24-converter': 'convertTime',
  'time-between-clocks': 'timeBetweenClocks',
  'time-meeting-cost-calculator': 'calculateMeetingCost',
  'time-of-day-bucketer': 'classifyTimeOfDay',
  'time-server-format-reference': 'formatReferenceRows',
  'time-time-duration-arithmetic': 'computeDurationArithmetic',
  'time-timecode-frames-converter': 'timecodeToFrames',
  'time-unit-converter': 'convertTimeUnit',
  'time-zone-meeting-planner': 'planMeeting',
  'timestamp-batch-converter': 'convertTimestampBatch',
  'timestamp-converter': 'convertTimestamp',
  'timezone-converter': 'convertTimezone',
  'unix-nanoseconds-converter': 'nanosecondsToDateTime',
  'unix-rollover-checker': 'buildRolloverMilestones',
  'unix-time-now': 'formatUnixInstant',
  'week-number': 'weekNumber',
  'week-of-month-finder': 'findWeekOfMonth',
  'week-to-date': 'weekToDateRange',
  'weekday-of-date': 'weekdayOfDate',
  'weeks-until-date': 'weeksUntilDate',
  'western-zodiac-sign': 'getWesternZodiacSign',
  'working-hours-calculator': 'calculateWorkingHours',
};

/** Published callable mappings only. The local catalog can be ahead of npm. */
export function getToolUsageInfo(tool: ToolMetaStatic) {
  if (tool.websiteOnly) return null;
  const installCommand = `npm install ${PACKAGE_NAME}@${PACKAGE_VERSION}`;
  const op = published.operations.find(item => item.slug === tool.slug);
  if (op) {
    const importPath = PACKAGE_NAME + '/agent';
    return {
      installCommand, importPath, importName: 'run', capability: 'agent', runtime: op.runtime,
      snippet: `import { run } from '${importPath}';\n\nconst result = run('${tool.slug}', ${JSON.stringify(op.example.input)});\nif (result.ok) console.log(result.value); // ${JSON.stringify(op.example.output)}`,
      note: op.description,
    };
  }
  if (published.developers.includes(tool.slug)) {
    const importPath = PACKAGE_NAME + '/developer-tools';
    return {
      installCommand, importPath, importName: 'runDeveloperTool', capability: 'direct', runtime: 'async-esm',
      snippet: `import { getDeveloperToolDefinition, runDeveloperTool } from '${importPath}';\n\nconst spec = getDeveloperToolDefinition('${tool.slug}');\nconsole.log(spec?.fields, typeof runDeveloperTool);`,
      note: 'Async runner. Inspect the string fields for this tool before supplying values. See the developer guide for an example.',
    };
  }
  const importName = tool.category === 'time' ? TIME_PRIMARY_EXPORTS[tool.slug]
    : tool.slug === 'image-converter' ? 'convert' : undefined;
  if (!importName) return null;
  const importPath = tool.category === 'time'
    ? `${PACKAGE_NAME}/time/${tool.slug}` : `${PACKAGE_NAME}/image/convert`;
  return {
    importName, importPath,
    installCommand, capability: 'direct', runtime: tool.category === 'image' ? 'wasm' : 'local-esm',
    snippet: `import { ${importName} } from '${importPath}';\n\nconsole.log(typeof ${importName}); // function`,
    note: `Published in v${PACKAGE_VERSION}. See the module's TypeScript declaration for arguments and return values.`,
  };
}
