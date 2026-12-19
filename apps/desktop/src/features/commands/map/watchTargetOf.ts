import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { pullRequestIdOf } from '../../voice/watch/pullRequestIdOf';
import type { WatchKind } from '../../voice/watch/watchKinds';
import { agentLabelOf } from './agentLabelOf';
import { sessionLabelOf } from './sessionLabelOf';
import type { WatchArgs } from './watchArgs';

type Params = {
  readonly state: AppStore;
  readonly kind: WatchKind;
  readonly args: WatchArgs;
};

export const watchTargetOf = ({ state, kind, args }: Params): VoiceFocusRef | null => {
  if (kind === 'sessionNeedsYou') {
    return args.session === undefined
      ? null
      : {
          kind: 'session',
          id: args.session,
          label: sessionLabelOf({ state, sessionId: args.session }),
        };
  }
  if (kind === 'agentFinished') {
    return args.agent === undefined
      ? null
      : { kind: 'agent', id: args.agent, label: agentLabelOf({ state, agentId: args.agent }) };
  }
  return args.pullRequest === undefined
    ? null
    : {
        kind: 'pullRequest',
        id: pullRequestIdOf({ pullRequest: args.pullRequest }),
        label: `#${args.pullRequest.number}`,
      };
};
