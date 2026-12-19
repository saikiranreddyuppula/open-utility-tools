'use client';

import { FileTask } from '@/tools/_shared/file-task';
import { split } from '@/lib/data/file-tasks';
import meta from './tool.config';

export default function Tool() {
  return <FileTask name={meta.name} task={split} />;
}
