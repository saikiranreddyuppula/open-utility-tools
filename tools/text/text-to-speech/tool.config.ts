import type { ToolMetaStatic } from '@/lib/registry/types';

export default {
  id: 'text-to-speech-v1',
  slug: 'text-to-speech',
  name: 'Text to Speech',
  description:
    'Listen to text or a TXT file, review a spoken summary or save English narration as a WAV file.',
  category: 'text',
  tags: ['speech', 'audio', 'voice', 'tts', 'wav'],
  keywords: ['read aloud', 'text to audio', 'text reader', 'listen to notes', 'summary', 'audiobook'],
  icon: 'Speech',
  relatedTools: ['pdf-to-speech', 'reading-time-estimator', 'text-file-to-utf8'],
  websiteOnly: true,
} satisfies ToolMetaStatic;
