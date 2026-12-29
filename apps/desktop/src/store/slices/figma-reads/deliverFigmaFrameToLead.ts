import type { AgentId, SessionId } from '@goodboy/types';
import { AUTO_CONFINED_ROLE } from '../turn/confinedRoleOf';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly url: string;
};

type LeadParams = Pick<Params, 'get' | 'sessionId'>;

const FOLLOW_UP_TEXT =
  'The Figma frame you could not read before is now saved to this session. Read it and go on with the task.';

const leadIdOf = ({ get, sessionId }: LeadParams): AgentId | null =>
  (get().sessionPhaseRuns[sessionId] ?? []).find(
    (agent) => agent.kind === AUTO_CONFINED_ROLE && agent.deletedAt === undefined,
  )?.id ?? null;

export const deliverFigmaFrameToLead = async ({ get, sessionId, url }: Params): Promise<void> => {
  const agentId = leadIdOf({ get, sessionId });
  if (agentId === null) {
    return;
  }
  const isSaved = await get().enqueueAgentMessage({
    turn: {
      id: `figma-frame:${sessionId}:${url}:${crypto.randomUUID()}`,
      agentId,
      content: FOLLOW_UP_TEXT,
      ownText: '',
      attachments: [],
      override: undefined,
    },
    shouldDropUnsaved: true,
  });
  if (!isSaved) {
    return;
  }
  void get().drainAgentQueue({ sessionId, agentId });
};
