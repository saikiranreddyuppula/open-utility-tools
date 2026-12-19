import type { ToolMetaStatic } from '@/lib/registry/types';

export default {
  id: 'data-batch-file-renamer-v1',
  slug: 'batch-file-renamer',
  name: 'Batch File Renamer',
  description:
    'Rename copies with lowercase names, numbers or text replacements. Check for conflicts and download one ZIP.',
  category: 'data',
  tags: ['rename', 'files', 'bulk', 'sequence', 'lowercase'],
  keywords: ['bulk rename files', 'number photos', 'replace filename text'],
  icon: 'Files',
  relatedTools: ['glob-preview', 'file-hash', 'image-thumbnail-batch'],
  websiteOnly: true,
} satisfies ToolMetaStatic;
