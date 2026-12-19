import type { ToolMetaStatic } from '@/lib/registry/types';

export default {
  id: 'data-duplicate-file-finder-v1',
  slug: 'duplicate-file-finder',
  name: 'Duplicate File Finder',
  description:
    'Find byte-for-byte matches among selected files and save a report showing how much space extra copies take.',
  category: 'data',
  tags: ['duplicates', 'files', 'storage', 'compare'],
  keywords: ['find duplicate files', 'identical files', 'disk cleanup'],
  icon: 'FileSearch',
  relatedTools: ['file-hash', 'hash-compare-verify', 'data-size-converter'],
  websiteOnly: true,
} satisfies ToolMetaStatic;
