import type { VoiceWatchCondition } from '@goodboy/types';
import { waitsForTextOf } from './waitsForTextOf';

type Params = {
  readonly condition: VoiceWatchCondition;
};

export const expiredTextOf = ({ condition }: Params): string =>
  `Stopped waiting for ${waitsForTextOf({ condition }).toLowerCase()}: 24 hours passed.`;
