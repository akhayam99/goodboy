import type { ComponentType } from 'react';
import { YourListScene } from './YourListScene';

export const YOUR_LIST_SCENES = {
  'your-list': YourListScene,
} satisfies Readonly<Record<string, ComponentType>>;
