import type { VoiceWatchCondition } from '@goodboy/types';
import { watchKindOf } from './watchKinds';

type Params = {
  readonly condition: VoiceWatchCondition;
};

export const waitsForTextOf = ({ condition }: Params): string => {
  const label = condition.ref.label;
  const kind = watchKindOf({ value: condition.kind });
  if (kind === null) {
    return `${label} to change`;
  }
  switch (kind) {
    case 'checksPassed':
      return `The checks of ${label} to pass`;
    case 'checksFailed':
      return `The checks of ${label} to fail`;
    case 'prApproved':
      return `${label} to be approved`;
    case 'prMerged':
      return `${label} to be merged`;
    case 'sessionNeedsYou':
      return `${label} to need you`;
    case 'agentFinished':
      return `${label} to finish`;
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
};
