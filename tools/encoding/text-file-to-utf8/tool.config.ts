import type { ToolMetaStatic } from '@/lib/registry/types';

export default {
  id: 'encoding-text-file-to-utf8-v1',
  slug: 'text-file-to-utf8',
  name: 'Text File to UTF-8',
  description:
    'Convert UTF-16, Windows-1252 or UTF-8 files to UTF-8. Check the text and choose whether to include a byte order mark.',
  category: 'encoding',
  tags: ['encoding', 'charset', 'bom', 'unicode'],
  keywords: ['convert text file encoding', 'utf16 to utf8', 'windows 1252', 'byte order mark'],
  icon: 'FileType',
  relatedTools: ['encoding-utf8-byte-inspector', 'unicode-inspector', 'encoding-unicode-normalization'],
  websiteOnly: true,
} satisfies ToolMetaStatic;
