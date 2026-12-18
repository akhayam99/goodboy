import type { VoiceWatchCondition, VoiceWatchThen } from '@goodboy/types';
import { watchKindOf } from './watchKinds';

type Params = {
  readonly condition: VoiceWatchCondition;
  readonly thenStep: VoiceWatchThen | null;
};

type ThenParams = {
  readonly thenStep: VoiceWatchThen | null;
};

const thenSentenceOf = ({ thenStep }: ThenParams): string => {
  if (thenStep === null) {
    return '';
  }
  if (thenStep.commandId === 'pullRequest.merge') {
    return ' You asked me to merge it then.';
  }
  return ' You asked me to open it then.';
};

export const firedTextOf = ({ condition, thenStep }: Params): string => {
  const label = condition.ref.label;
  const then = thenSentenceOf({ thenStep });
  const kind = watchKindOf({ value: condition.kind });
  if (kind === null) {
    return `${label} changed.${then}`;
  }
  switch (kind) {
    case 'checksPassed':
      return `Checks of ${label} passed.${then}`;
    case 'checksFailed':
      return `Checks of ${label} failed.${then}`;
    case 'prApproved':
      return `${label} was approved.${then}`;
    case 'prMerged':
      return `${label} was merged.${then}`;
    case 'sessionNeedsYou':
      return `${label} needs you.${then}`;
    case 'agentFinished':
      return `${label} finished.${then}`;
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
};
