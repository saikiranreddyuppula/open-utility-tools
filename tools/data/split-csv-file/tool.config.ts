import type { ToolMetaStatic } from '@/lib/registry/types';

export default {
  id: 'data-split-csv-file-v1',
  slug: 'split-csv-file',
  name: 'Split CSV File',
  description: 'Split a CSV by row count or column value. Download a ZIP with the header on every part.',
  category: 'data',
  tags: ['csv', 'split', 'partition', 'spreadsheet'],
  keywords: ['split csv files', 'group by column', 'batch rows'],
  icon: 'FileStack',
  relatedTools: ['csv-viewer', 'csv-delimiter-converter', 'csv-column-selector'],
  websiteOnly: true,
} satisfies ToolMetaStatic;
