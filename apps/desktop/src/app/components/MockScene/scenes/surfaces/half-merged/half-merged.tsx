import type { ComponentType } from 'react';
import { HalfMergedScene } from './HalfMergedScene';

export const HALF_MERGED_SCENES = {
  'half-merged-light': () => <HalfMergedScene theme="light" />,
  'half-merged-dark': () => <HalfMergedScene theme="dark" />,
} satisfies Readonly<Record<string, ComponentType>>;
