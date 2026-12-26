import {
  listAutoDelegations,
  listAutoTreesOfSession,
  listAutoTreesToRecover,
  type AutoTree,
} from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import { LeadElsewhereError } from '../../../features/auto/leadElsewhereError';
import { stopLeadRun } from '../../../features/auto/stopLeadRun';
import { isTurnStateLive } from '../../../features/session/agent-lifecycle';
import { tauriDatabase } from '../../../shared/lib/db';
import type { AppStore } from '../../store';
import { CHECK_STATE } from '../../slices/notifications/errorRecovery';
import { hasLiveRun } from './hasLiveRun';
import { isTreeAtWork } from './isTreeAtWork';
import type { StopWorkScope } from './stopPlanOf';

type LeadState = Pick<AppStore, 'sessions' | 'agentTurnState' | 'reportError'>;

type ScopeParams = {
  readonly getState: () => LeadState;
  readonly scope: StopWorkScope;
};

type Params = ScopeParams & {
  readonly isLeaving: boolean;
};

export type StoppedLeads = Readonly<{
  stopped: number;
  stillRunning: number;
  stoppedLeadIds: ReadonlyArray<AgentId>;
  memberIds: ReadonlySet<AgentId>;
}>;

export const NO_LEADS: StoppedLeads = {
  stopped: 0,
  stillRunning: 0,
  stoppedLeadIds: [],
  memberIds: new Set(),
};

type LeadParams = {
  readonly tree: AutoTree;
};

type LeadAtWork = Readonly<{
  tree: AutoTree;
  memberIds: ReadonlyArray<AgentId>;
}>;

const leadAtWorkOf = async ({ tree }: LeadParams): Promise<ReadonlyArray<LeadAtWork>> => {
  const delegations = await listAutoDelegations({ db: tauriDatabase, treeId: tree.id });
  if (!isTreeAtWork({ tree, delegations })) {
    return [];
  }
  const openChildIds = delegations
    .filter((delegation) => delegation.state !== 'settled')
    .map((delegation) => delegation.childAgentId);
  return [{ tree, memberIds: [tree.rootAgentId, ...openChildIds] }];
};

const treesInScope = async ({ getState, scope }: ScopeParams): Promise<ReadonlyArray<AutoTree>> => {
  if (scope.kind === 'session') {
    return listAutoTreesOfSession({ db: tauriDatabase, sessionId: scope.sessionId });
  }
  const sessionIds = new Set(getState().sessions.map((session) => session.id));
  if (sessionIds.size === 0) {
    return [];
  }
  const trees = await listAutoTreesToRecover({ db: tauriDatabase });
  return trees.filter((tree) => sessionIds.has(tree.sessionId));
};

const leadsInScope = async ({
  getState,
  scope,
}: ScopeParams): Promise<ReadonlyArray<LeadAtWork> | null> => {
  try {
    const trees = await treesInScope({ getState, scope });
    return (await Promise.all(trees.map((tree) => leadAtWorkOf({ tree })))).flat();
  } catch (error) {
    void getState().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't read which Leads are at work",
      error,
      ...(scope.kind === 'session' && { sessionId: scope.sessionId }),
    });
    return null;
  }
};

export const stopLeadsAtWork = async ({
  getState,
  scope,
  isLeaving,
}: Params): Promise<StoppedLeads> => {
  const leads = await leadsInScope({ getState, scope });
  if (leads === null) {
    return { ...NO_LEADS, stillRunning: 1 };
  }
  const results = await Promise.all(
    leads.map(async ({ tree, memberIds }) => {
      const live = memberIds.filter((agentId) =>
        isTurnStateLive({ turnState: getState().agentTurnState[agentId], includeBlocked: true }),
      );
      try {
        await stopLeadRun({ treeId: tree.id });
        return { stopped: live.length, stillRunning: 0, leadId: tree.rootAgentId };
      } catch (error) {
        const isRunElsewhere = isLeaving && error instanceof LeadElsewhereError;
        const canStayAtWork =
          scope.kind === 'all' || !(await hasLiveRun({ tree }).catch(() => true));
        if (isRunElsewhere && canStayAtWork) {
          return { stopped: 0, stillRunning: 0, leadId: null };
        }
        void getState().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't stop the run",
          error,
          sessionId: tree.sessionId,
        });
        const after = live.filter((agentId) =>
          isTurnStateLive({ turnState: getState().agentTurnState[agentId], includeBlocked: true }),
        );
        return {
          stopped: live.length - after.length,
          stillRunning: Math.max(after.length, 1),
          leadId: null,
        };
      }
    }),
  );
  return {
    stopped: results.reduce((sum, result) => sum + result.stopped, 0),
    stillRunning: results.reduce((sum, result) => sum + result.stillRunning, 0),
    stoppedLeadIds: results.flatMap((result) => (result.leadId === null ? [] : [result.leadId])),
    memberIds: new Set(leads.flatMap((lead) => [...lead.memberIds])),
  };
};
