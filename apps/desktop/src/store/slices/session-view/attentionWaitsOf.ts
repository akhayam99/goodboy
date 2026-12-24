import type { Agent, Session } from '@goodboy/types';
import type { AppState } from '../../types';
import { pendingAsksOf } from '../browser-lend/pendingAsksOf';
import { autoFailedRootsOf } from './autoRoots/autoFailedRootsOf';
import { autoLimitRootsOf } from './autoRoots/autoLimitRootsOf';
import { autoWaitRootsOf, type AutoWaitState } from './autoRoots/autoWaitRootsOf';

type AttentionWaitsState = Pick<AppState, 'sessionPhaseRuns'> &
  AutoWaitState &
  Partial<Pick<AppState, 'sessionSlackDrafts' | 'browserLends'>>;

export type AttentionWaits = {
  readonly hasLimitPausedRun: boolean;
  readonly hasAutoNeedsYou: boolean;
  readonly hasAutoFailed: boolean;
  readonly hasSlackReplyWaiting: boolean;
  readonly hasBrowserAsk: boolean;
};

type Params = {
  readonly state: AttentionWaitsState;
  readonly session: Session;
  readonly settledAt?: () => number | null;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

const NEVER_SETTLED = (): null => null;

export const attentionWaitsOf = ({
  state,
  session,
  settledAt = NEVER_SETTLED,
}: Params): AttentionWaits => {
  const sessionId = session.id;
  const agents = state.sessionPhaseRuns[sessionId] ?? NO_AGENTS;
  return {
    hasLimitPausedRun: autoLimitRootsOf({ state, session, agents }).length > 0,
    hasAutoNeedsYou: autoWaitRootsOf({ state, session, agents }).length > 0,
    hasAutoFailed: autoFailedRootsOf({ state, session, agents, settledAt }).length > 0,
    hasSlackReplyWaiting: (state.sessionSlackDrafts?.[sessionId] ?? []).some(
      (draft) => draft.status === 'pending',
    ),
    hasBrowserAsk: pendingAsksOf({ lends: state.browserLends?.[sessionId] }).length > 0,
  };
};
