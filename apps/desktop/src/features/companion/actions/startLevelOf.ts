import type { AutoLevel } from '@goodboy/core/auto';
import type { StartKind } from '../contract/vocabulary';

type Params = {
  readonly startKind: StartKind;
  readonly level: AutoLevel | null;
};

export const startLevelOf = ({ startKind, level }: Params): AutoLevel | null =>
  startKind === 'agentScout' ? null : level;
