import type { Agent, Session } from '@goodboy/types';
import { autoGroupOf } from '../../../../features/auto/autoGroupOf';
import { autoRootsOf } from '../../../../features/auto/autoRootsOf';
import { autoTreeWordOf, type AutoTreeState } from '../../../../features/auto/autoTreeWordOf';
import { liveAutoViewsOf } from '../../../../features/auto/liveAutoViewsOf';
import { cachedEndedRunIdsOf } from '../settle/cachedEndedRunIdsOf';
import type { AutoWaitState } from './autoWaitRootsOf';

export type AutoTreeStateEntry = Readonly<{
  root: Agent;
  state: AutoTreeState;
  isStuck: boolean;
  at: number;
}>;

type Params = {
  readonly state: AutoWaitState;
  readonly session: Session;
  readonly agents: ReadonlyArray<Agent>;
};

const NO_CLOCK = 0;

export const autoTreeStatesOf = ({
  state,
  session,
  agents,
}: Params): ReadonlyArray<AutoTreeStateEntry> => {
  const views = liveAutoViewsOf({
    views: state.autoTreeViews?.[session.id] ?? [],
    agents,
  });
  if (views.length === 0) {
    return [];
  }
  const now = state.autoClockAt ?? NO_CLOCK;
  const endedAgentIds = new Set(cachedEndedRunIdsOf({ state, sessionId: session.id }));
  return autoRootsOf({ agents, kindOverride: state.agentKindOverride ?? {} }).flatMap((root) => {
    const view = views.find((candidate) => candidate.tree.rootAgentId === root.id);
    if (view === undefined) {
      return [];
    }
    const tree = autoTreeWordOf({
      view,
      rootTurn: state.agentTurnState[root.id] ?? null,
      isEnded: endedAgentIds.has(root.id),
      isAgentAsking: false,
    });
    return [
      {
        root,
        state: tree.state,
        isStuck: autoGroupOf({ view, agents, now })?.isStuck === true,
        at: view.tree.updatedAt,
      },
    ];
  });
};
