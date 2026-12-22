import type { VoiceWatchRecord } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { pullRequestIdOf } from '../../voice/watch/pullRequestIdOf';
import type { WatchStopArgs } from './watchStopArgs';

type Params = {
  readonly state: AppStore;
  readonly args: WatchStopArgs;
};

export const watchesMatchingOf = ({ state, args }: Params): ReadonlyArray<VoiceWatchRecord> => {
  const targets = [
    args.pullRequest === undefined ? null : pullRequestIdOf({ pullRequest: args.pullRequest }),
    args.session ?? null,
    args.agent ?? null,
  ].filter((id): id is string => id !== null);
  return Object.values(state.voiceWatches)
    .filter((watch) => watch.workspaceId === args.workspace && watch.state === 'waiting')
    .filter((watch) => args.condition === undefined || watch.condition.kind === args.condition)
    .filter((watch) => targets.length === 0 || targets.includes(watch.condition.ref.id))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
};
