import type { ComponentType } from 'react';
import { YourListScene } from './YourListScene';

export const YOUR_LIST_SCENES = {
  'your-list': () => <YourListScene isPenOpen={false} />,
  'your-list-long': () => <YourListScene isPenOpen={false} isLong />,
  'your-list-long-pen': () => <YourListScene isPenOpen isLong />,
  'your-list-pen': () => <YourListScene isPenOpen />,
} satisfies Readonly<Record<string, ComponentType>>;
