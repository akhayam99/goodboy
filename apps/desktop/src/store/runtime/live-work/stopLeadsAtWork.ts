import { listAutoDelegations, listAutoTreesOfSession, type AutoTree } from '@goodboy/db';
import type { AgentId, SessionId } from '@goodboy/types';
import { stopLeadRun } from '../../../features/auto/stopLeadRun';
import { isTurnStateLive } from '../../../features/session/agent-lifecycle';
import { tauriDatabase } from '../../../shared/lib/db';
import type { AppStore } from '../../store';
import { CHECK_STATE } from '../../slices/notifications/errorRecovery';
import { isTreeAtWork } from './isTreeAtWork';

type LeadState = Pick<AppStore, 'agentTurnState' | 'reportError'>;

type Params = {
  readonly getState: () => LeadState;
  readonly sessionId: SessionId;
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

export const stopLeadsAtWork = async ({ getState, sessionId }: Params): Promise<StoppedLeads> => {
  const trees = await listAutoTreesOfSession({ db: tauriDatabase, sessionId });
  const leads = (await Promise.all(trees.map((tree) => leadAtWorkOf({ tree })))).flat();
  const results = await Promise.all(
    leads.map(async ({ tree, memberIds }) => {
      const live = memberIds.filter((agentId) =>
        isTurnStateLive({ turnState: getState().agentTurnState[agentId], includeBlocked: true }),
      );
      try {
        await stopLeadRun({ treeId: tree.id });
        return { stopped: live.length, stillRunning: 0, leadId: tree.rootAgentId };
      } catch (error) {
        void getState().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't stop the run",
          error,
          sessionId,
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
