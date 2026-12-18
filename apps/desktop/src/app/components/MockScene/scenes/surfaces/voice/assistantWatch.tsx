import type { ComponentType } from 'react';
import { ThemedScene } from '../../u37/ThemedScene';
import { WatchScene } from './WatchScene';

export const ASSISTANT_WATCH_SCENES = {
  'assistant-watch': () => (
    <ThemedScene theme="dark">
      <WatchScene variant="turn" />
    </ThemedScene>
  ),
  'assistant-watch-list': () => (
    <ThemedScene theme="dark">
      <WatchScene variant="list" />
    </ThemedScene>
  ),
} satisfies Readonly<Record<string, ComponentType>>;
