'use client';

import { FileTask } from '@/tools/_shared/file-task';
import { utf8 } from '@/lib/data/file-tasks';
import meta from './tool.config';

export default function Tool() {
  return <FileTask name={meta.name} task={utf8} />;
}
