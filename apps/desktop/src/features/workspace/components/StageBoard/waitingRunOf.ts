import type { Agent, Session, SessionAttentionReason } from '@goodboy/types';
import type { AppState } from '../../../../store/types';
import { autoFailedRootsOf } from '../../../../store/slices/session-view/autoRoots/autoFailedRootsOf';
import { autoLimitRootsOf } from '../../../../store/slices/session-view/autoRoots/autoLimitRootsOf';
import {
  autoWaitRootsOf,
  type AutoWaitState,
} from '../../../../store/slices/session-view/autoRoots/autoWaitRootsOf';
import { cachedEndedRunIdsOf } from '../../../../store/slices/session-view/settle/cachedEndedRunIdsOf';
import { heldFirstRootsOf } from '../../../../store/slices/session-view/autoRoots/heldFirstRootsOf';
import { autoTreeWordOf } from '../../../auto/autoTreeWordOf';
import { autoRunTitleOf } from '../../../session/autoRunTitleOf';
import { holdWaitWords } from './holdWaitWords';
import { leadWaitWordsOf, type WaitWords } from './leadWaitWordsOf';
import { mergedHoldWaitWords } from './mergedHoldWaitWords';
import type { LeadStopState } from '@goodboy/core/auto';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';

export type WaitingRunState = AutoWaitState &
  Pick<AppState, 'sessionPhaseRuns' | 'autoTreeViews' | 'transcripts' | 'settings'>;

export type WaitingRun = Readonly<{
  title: string;
  words: string;
  verb: string;
  more: number;
}>;

type Params = {
  readonly state: WaitingRunState;
  readonly session: Session;
  readonly reason: SessionAttentionReason | null;
};

type Named = Omit<WaitingRun, 'more'>;

const OPEN_RUN = 'Open run';

const NO_AGENTS: ReadonlyArray<Agent> = [];

type WaitParams = {
  readonly view: AutoTreeView;
  readonly lead: LeadStopState;
};

const waitWordsOf = ({ view, lead }: WaitParams): WaitWords | null => {
  if (lead.stop === 'waitsForYou' && view.mergedHold != null) {
    return mergedHoldWaitWords({ hold: view.mergedHold });
  }
  if (lead.stop === 'waitsForYou' && view.hold != null) {
    return holdWaitWords({ suggestion: view.hold.suggestion });
  }
  return leadWaitWordsOf({ lead });
};

type RootsParams = {
  readonly state: WaitingRunState;
  readonly session: Session;
  readonly roots: ReadonlyArray<Agent>;
  readonly fallback: string;
};

const leadRunsOf = ({ state, session, roots, fallback }: RootsParams): ReadonlyArray<Named> => {
  const endedAgentIds = new Set(cachedEndedRunIdsOf({ state, sessionId: session.id }));
  return roots.flatMap((root) => {
    const view = state.autoTreeViews?.[session.id]?.find(
      (candidate) => candidate.tree.rootAgentId === root.id,
    );
    if (view === undefined) {
      return [];
    }
    const { lead } = autoTreeWordOf({
      view,
      rootTurn: state.agentTurnState[root.id] ?? null,
      isEnded: endedAgentIds.has(root.id),
      isAgentAsking: false,
    });
    const wait = waitWordsOf({ view, lead });
    const title = autoRunTitleOf({ state, sessionId: session.id, agentId: root.id });
    return title === null
      ? []
      : [{ title, words: wait?.words ?? fallback, verb: wait?.verb ?? OPEN_RUN }];
  });
};

const waitingRunsOf = ({ state, session, reason }: Params): ReadonlyArray<Named> => {
  const agents = state.sessionPhaseRuns[session.id] ?? NO_AGENTS;
  if (reason === 'auto-needs-you') {
    const roots = heldFirstRootsOf({
      state,
      sessionId: session.id,
      roots: autoWaitRootsOf({ state, session, agents }),
    });
    return leadRunsOf({ state, session, roots, fallback: 'Asks you' });
  }
  if (reason === 'agent-error') {
    const roots = autoFailedRootsOf({ state, session, agents });
    return leadRunsOf({ state, session, roots, fallback: 'Stopped on a failure' });
  }
  if (reason === 'run-paused-at-limit') {
    const roots = autoLimitRootsOf({ state, session, agents });
    return leadRunsOf({ state, session, roots, fallback: 'Paused at its limit' });
  }
  return [];
};

export const waitingRunOf = ({ state, session, reason }: Params): WaitingRun | null => {
  const [first, ...rest] = waitingRunsOf({ state, session, reason });
  return first === undefined ? null : { ...first, more: rest.length };
};
