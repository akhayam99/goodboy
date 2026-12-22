import type { VoiceWatchCondition } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { agentFinishedOf } from './readers/agentFinishedOf';
import { pullRequestSnapshotOf } from './readers/pullRequestSnapshotOf';
import { sessionNeedsYouOf } from './readers/sessionNeedsYouOf';
import { pullRequestWatchReadOf } from './pullRequestWatchReadOf';
import { GONE, type WatchRead } from './watchRead';
import { watchKindOf } from './watchKinds';

type Params = {
  readonly state: AppStore;
  readonly condition: VoiceWatchCondition;
};

export const watchStateOf = ({ state, condition }: Params): WatchRead => {
  const kind = watchKindOf({ value: condition.kind });
  const read = { state, ref: condition.ref };
  switch (kind) {
    case 'checksPassed':
    case 'checksFailed':
    case 'prApproved':
    case 'prMerged':
      return pullRequestWatchReadOf({ kind, snapshot: pullRequestSnapshotOf(read) });
    case 'sessionNeedsYou':
      return sessionNeedsYouOf(read);
    case 'agentFinished':
      return agentFinishedOf(read);
    case null:
      return GONE;
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
};
