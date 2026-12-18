import type { VoiceWatchCondition } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { agentFinishedOf } from './readers/agentFinishedOf';
import { checksFailedOf } from './readers/checksFailedOf';
import { checksPassedOf } from './readers/checksPassedOf';
import { prApprovedOf } from './readers/prApprovedOf';
import { prMergedOf } from './readers/prMergedOf';
import { sessionNeedsYouOf } from './readers/sessionNeedsYouOf';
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
      return checksPassedOf(read);
    case 'checksFailed':
      return checksFailedOf(read);
    case 'prApproved':
      return prApprovedOf(read);
    case 'prMerged':
      return prMergedOf(read);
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
