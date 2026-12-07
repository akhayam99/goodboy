import type { ComponentType } from 'react';
import { StartPageScene } from '../u27/startPage/StartPageScene';
import { ThemedScene } from './ThemedScene';

export const U37_COMPOSER_SCENES = {
  'u37-composer-new-session-light': () => (
    <ThemedScene theme="light">
      <StartPageScene draft={{ startKind: 'auto' }} />
    </ThemedScene>
  ),
  'u37-composer-new-session-dark': () => (
    <ThemedScene theme="dark">
      <StartPageScene draft={{ startKind: 'auto' }} />
    </ThemedScene>
  ),
} satisfies Readonly<Record<string, ComponentType>>;
