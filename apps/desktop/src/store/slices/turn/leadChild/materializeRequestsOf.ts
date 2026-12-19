import { extractMaterializeRequests } from '@goodboy/core/context';
import type { AgentId, ProviderRunId, SessionId } from '@goodboy/types';
import { nowIso } from '../../project-mounts/nowIso';
import type { GetFn } from '../types';
import { isLeadChild } from './isLeadChild';

const LEAD_CHILD_REFUSAL =
  "materialize refused: a Lead child can't add projects. The Lead mounts the area it names in the delegate block. Close and say in one line which project the work needs, then the Lead delegates again naming that area.";

type Params = Readonly<{
  get: GetFn;
  sessionId: SessionId;
  agentId: AgentId;
  runId: ProviderRunId;
  assistantText: string;
}>;

export const materializeRequestsOf = async ({
  get,
  sessionId,
  agentId,
  runId,
  assistantText,
}: Params): Promise<ReturnType<typeof extractMaterializeRequests>> => {
  const requests = extractMaterializeRequests(assistantText);
  if (requests.length === 0) {
    return requests;
  }
  if (!(await isLeadChild({ agentId }))) {
    return requests;
  }
  get().appendTurnEvent(agentId, sessionId, {
    kind: 'error',
    runId,
    message: LEAD_CHILD_REFUSAL,
    at: nowIso({}),
  });
  return [];
};
