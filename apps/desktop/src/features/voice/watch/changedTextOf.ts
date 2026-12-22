import type { VoiceWatchCondition } from '@goodboy/types';

type Params = {
  readonly condition: VoiceWatchCondition;
};

export const changedTextOf = ({ condition }: Params): string =>
  `${condition.ref.label} has new commits since you asked.`;
