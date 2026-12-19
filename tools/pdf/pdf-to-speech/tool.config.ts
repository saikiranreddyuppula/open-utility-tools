import type { ToolMetaStatic } from '@/lib/registry/types';

export default {
  id: 'pdf-to-speech-v1',
  slug: 'pdf-to-speech',
  name: 'PDF to Speech',
  description:
    'Read selected PDF pages aloud, correct the extracted text and save English audio as a WAV file.',
  category: 'pdf',
  tags: ['pdf', 'speech', 'audio', 'tts', 'wav'],
  keywords: [
    'read pdf aloud',
    'listen to pdf',
    'pdf reader',
    'pdf to audio',
    'extract text',
    'spoken summary',
  ],
  icon: 'Headphones',
  relatedTools: ['text-to-speech', 'split-pdf', 'pdf-metadata'],
  websiteOnly: true,
} satisfies ToolMetaStatic;
