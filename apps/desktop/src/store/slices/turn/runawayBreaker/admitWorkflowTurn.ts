import type { AgentId, SessionId } from '@goodboy/types';
import { sessionBudgetBlockAfterLoad } from '../../workflows/budgetBlock';
import { claimWorkflowTurn } from '../workflowTurnBreaker';
import type { GetFn } from '../types';
import { readAgentRunLimit } from './readAgentRunLimit';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export type WorkflowTurnAdmission = 'admitted' | 'tripped' | 'overLimit';

export const admitWorkflowTurn = async ({
  get,
  sessionId,
  agentId,
}: Params): Promise<WorkflowTurnAdmission> => {
  const { isLimited } = await readAgentRunLimit({ get, sessionId, agentId });
  if (!isLimited) {
    return claimWorkflowTurn({ agentId, nowMs: Date.now() }) === 'tripped' ? 'tripped' : 'admitted';
  }
  const sessionBlock = await sessionBudgetBlockAfterLoad({ get, sessionId });
  return sessionBlock === null ? 'admitted' : 'overLimit';
};
