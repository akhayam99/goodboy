import type { AgentId, MountId, SessionId } from '@goodboy/types';
import type { LeadCandidate } from '../../../features/work/sendToLead/leadCandidatesOf';
import { SEND_TO_LEAD_COPY } from '../../../features/work/sendToLead/sendToLeadCopy';
import { markHanded, type Asked } from './markHanded';
import { rebaseLeadKeyOf } from './rebaseLeadKeyOf';
import type { GetFn, ResolveAcceptedParams, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly candidate: LeadCandidate;
  readonly goal: string;
  readonly asked: ReadonlyArray<Asked>;
  readonly tidyMountIds: ReadonlyArray<MountId>;
  readonly onAccepted?: (params: ResolveAcceptedParams) => void;
};

export const handRebaseToLead = async ({
  set,
  get,
  sessionId,
  candidate,
  goal,
  asked,
  tidyMountIds,
  onAccepted,
}: Params): Promise<AgentId> => {
  const handedMountIds = asked.map((entry) => entry.mountId);
  const key = rebaseLeadKeyOf({ sessionId, mountIds: [...handedMountIds, ...tidyMountIds] });
  const [first] = asked;
  await get().sendToLead({
    key,
    sessionId,
    text: goal,
    note: '',
    threadId: null,
    mountId: first?.mountId ?? null,
    branch: first?.branch.branch ?? null,
    handedMountIds,
    candidate,
  });
  const sent = get().sentToLead[key];
  if (sent?.phase === 'waiting') {
    return candidate.rootAgentId;
  }
  if (sent?.phase !== 'sent') {
    const failure = sent?.failure ?? SEND_TO_LEAD_COPY.notDelivered;
    get().dismissSentToLead({ key });
    throw new Error(failure);
  }
  markHanded({ set, sessionId, asked, agentId: candidate.rootAgentId });
  onAccepted?.({ agentId: candidate.rootAgentId });
  return candidate.rootAgentId;
};
