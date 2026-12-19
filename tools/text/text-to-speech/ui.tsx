'use client';

import { Reader } from '@/tools/_shared/speech/reader';
import meta from './tool.config';

export default function Tool() {
  return <Reader name={meta.name} pdf={false} />;
}
