import type { AutoTreeId, SessionId } from '@goodboy/types';
import { endedLeadIdsOf } from '../work/endedLeadIdsOf';
import { workRowsOf } from '../../../features/work/workRowsOf';
import type { AgentId } from '@goodboy/types';
import type { GetFn } from '../../slice-types';
import { sessionById } from '../sessions/sessionIndex';

type Params = Readonly<{
  get: GetFn;
  sessionId: SessionId;
  treeId: AutoTreeId;
}>;

const NO_TURNS = {};

export const isLeadStillOpen = async ({ get, sessionId, treeId }: Params): Promise<boolean> => {
  const workspaceId = sessionById(get().sessions, sessionId)?.workspaceId ?? null;
  if (workspaceId === null) {
    return false;
  }
  await get().loadWorkLeads({ workspaceId });
  const leads = get().workLeads.filter((lead) => lead.treeId === treeId);
  const endedAgentIds: ReadonlySet<AgentId> = new Set(endedLeadIdsOf({ state: get(), leads }));
  return (
    workRowsOf({ leads, runTurns: NO_TURNS, questions: [], endedAgentIds, filter: 'open' }).rows
      .length > 0
  );
};
