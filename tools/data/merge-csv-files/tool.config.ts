import type { ToolMetaStatic } from '@/lib/registry/types';

export default {
  id: 'data-merge-csv-files-v1',
  slug: 'merge-csv-files',
  name: 'Merge CSV Files',
  description:
    'Append CSV files under one header. Match columns by name even when exports use a different order.',
  category: 'data',
  tags: ['csv', 'merge', 'append', 'spreadsheet'],
  keywords: ['combine csv files', 'concatenate csv', 'stack rows'],
  icon: 'Combine',
  relatedTools: ['csv-viewer', 'csv-dedupe', 'csv-rename-headers'],
  websiteOnly: true,
} satisfies ToolMetaStatic;
