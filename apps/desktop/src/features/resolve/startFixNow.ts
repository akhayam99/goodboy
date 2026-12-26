import type { MountId, ResolveCommitStyle, ResolveLaunchMode, SessionId } from '@goodboy/types';
import { sessionResolveStyle } from '../../store/sessionReplySettings';
import type { AppStore } from '../../store/store';
import { checkWorkLockOf } from '../branch/checks/checkWorkLockOf';
import type { AgentKindRouting } from '../session/agent-kind';
import { fixCommentsAgentName } from './components/FixCommentsDrawer/fixCommentsCopy';
import { draftRoutingOf } from './draftRouting';
import { launchChoiceOf } from './launchChoice';
import { parentResolverOf } from './parentResolverOf';
import { startBatch, type StartedBatch } from './startBatch';

type Params = {
  readonly getState: () => AppStore;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly threadIds: ReadonlyArray<string>;
  readonly routing?: AgentKindRouting;
  readonly hint?: string;
  readonly mode?: ResolveLaunchMode;
};

type StyleParams = Pick<Params, 'getState' | 'sessionId'>;

const storedCommitStyle = ({ getState, sessionId }: StyleParams): ResolveCommitStyle => {
  const state = getState();
  const last = state.sessionResolveBatches[sessionId]?.at(-1)?.launchChoice.commitStyle ?? null;
  return last ?? sessionResolveStyle({ state, sessionId }).commitStyle;
};

export const startFixNow = async ({
  getState,
  sessionId,
  mountId,
  threadIds,
  routing,
  hint = '',
  mode = 'apply',
}: Params): Promise<StartedBatch> => {
  const state = getState();
  const lock = checkWorkLockOf({ state, sessionId, mountId });
  if (lock !== null) {
    throw new Error(lock);
  }
  const parentAgentId = parentResolverOf({
    attempts: state.sessionResolveAttempts[sessionId] ?? [],
    agents: state.sessionPhaseRuns[sessionId] ?? [],
    threadIds,
  });
  return startBatch({
    getState,
    sessionId,
    threadIds,
    ...(mountId !== null && { mountId }),
    name: fixCommentsAgentName({ count: threadIds.length }),
    ...(parentAgentId !== undefined && { parentAgentId }),
    launchChoice: launchChoiceOf({
      routing: routing ?? draftRoutingOf({ state, sessionId }),
      commitStyle: storedCommitStyle({ getState, sessionId }),
      hint,
      mode,
    }),
  });
};
