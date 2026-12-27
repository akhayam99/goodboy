import type { MountId, ResolveCommitStyle, SessionId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { sessionResolveStyle } from '../../store/sessionReplySettings';
import { checkWorkLockOf } from '../branch/checks/checkWorkLockOf';
import type { AgentKindRouting } from '../session/agent-kind';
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
  readonly hint?: string | null;
  readonly name?: string;
};

type StyleParams = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

const storedCommitStyleOf = ({ state, sessionId }: StyleParams): ResolveCommitStyle =>
  state.sessionResolveBatches[sessionId]?.at(-1)?.launchChoice.commitStyle ??
  sessionResolveStyle({ state, sessionId }).commitStyle;

export const startFixes = async ({
  getState,
  sessionId,
  mountId,
  threadIds,
  routing,
  hint = null,
  name,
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
    ...(name !== undefined && { name }),
    ...(parentAgentId !== undefined && { parentAgentId }),
    launchChoice: launchChoiceOf({
      routing: routing ?? draftRoutingOf({ state, sessionId }),
      commitStyle: storedCommitStyleOf({ state, sessionId }),
      hint,
    }),
  });
};
