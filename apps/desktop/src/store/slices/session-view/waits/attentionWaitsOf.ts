import type { Agent, Session } from '@goodboy/types';
import type { AppState } from '../../../types';
import { autoFailedRootsOf } from '../autoRoots/autoFailedRootsOf';
import { autoLimitRootsOf } from '../autoRoots/autoLimitRootsOf';
import { autoWaitRootsOf, type AutoWaitState } from '../autoRoots/autoWaitRootsOf';
import { outsideWaitsOf, type OutsideWaits, type OutsideWaitsState } from './outsideWaitsOf';

type AttentionWaitsState = Pick<AppState, 'sessionPhaseRuns'> & AutoWaitState & OutsideWaitsState;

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
  readonly outside?: OutsideWaits;
  readonly settledAt?: () => number | null;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

const NEVER_SETTLED = (): null => null;

export const attentionWaitsOf = ({
  state,
  session,
  outside = outsideWaitsOf({ state, sessionId: session.id }),
  settledAt = NEVER_SETTLED,
}: Params): AttentionWaits => {
  const sessionId = session.id;
  const agents = state.sessionPhaseRuns[sessionId] ?? NO_AGENTS;
  return {
    hasLimitPausedRun: autoLimitRootsOf({ state, session, agents }).length > 0,
    hasAutoNeedsYou: autoWaitRootsOf({ state, session, agents }).length > 0,
    hasAutoFailed: autoFailedRootsOf({ state, session, agents, settledAt }).length > 0,
    hasSlackReplyWaiting: outside.hasSlackReplyWaiting,
    hasBrowserAsk: outside.hasBrowserAsk,
  };
};
