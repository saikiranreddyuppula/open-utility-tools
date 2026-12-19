import type { ToolMetaStatic } from '@/lib/registry/types';

const meta: ToolMetaStatic = {
  id: 'text-reading-time-estimator-v1',
  name: 'Reading & Speaking Time Estimator',
  slug: 'reading-time-estimator',
  description: 'Estimate how long text takes to read silently and to speak aloud.',
  category: 'text',
  tags: ['reading', 'time', 'words', 'speech', 'wpm'],
  keywords: ['reading time', 'speaking time', 'words per minute', 'wpm', 'speech duration', 'estimate'],
  icon: 'Clock3',
  relatedTools: ['text-to-speech'],
};

export default meta;
