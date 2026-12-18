import type { VoiceWatchThen } from '@goodboy/types';
import type { WatchKind } from '../../voice/watch/watchKinds';
import type { WatchArgs } from './watchArgs';

type Params = {
  readonly kind: WatchKind;
  readonly args: WatchArgs;
};

export type ThenResult =
  | { readonly isOk: true; readonly thenStep: VoiceWatchThen | null }
  | { readonly isOk: false; readonly reason: string };

const MERGE_KINDS: ReadonlyArray<WatchKind> = ['checksPassed', 'prApproved'];
const OPEN_KINDS: ReadonlyArray<WatchKind> = ['sessionNeedsYou', 'agentFinished'];

export const watchThenOf = ({ kind, args }: Params): ThenResult => {
  if (args.then === undefined) {
    return { isOk: true, thenStep: null };
  }
  if (args.then === 'merge') {
    if (!MERGE_KINDS.includes(kind) || args.pullRequest === undefined) {
      return { isOk: false, reason: 'A merge can follow passed checks or an approval.' };
    }
    return {
      isOk: true,
      thenStep: {
        commandId: 'pullRequest.merge',
        args: { pullRequest: { repo: args.pullRequest.repo, number: args.pullRequest.number } },
      },
    };
  }
  if (args.then === 'open') {
    if (!OPEN_KINDS.includes(kind) || args.session === undefined) {
      return { isOk: false, reason: 'Opening can follow a session or an agent only.' };
    }
    return {
      isOk: true,
      thenStep: { commandId: 'session.open', args: { session: args.session } },
    };
  }
  return { isOk: false, reason: 'I can only merge or open after a watch.' };
};
