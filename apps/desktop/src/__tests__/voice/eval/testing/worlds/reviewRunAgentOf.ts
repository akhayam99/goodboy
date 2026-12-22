import { brandId, type Agent, type AgentId, type MountId, type SessionId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import type { ReviewRunPhase } from './reviewSceneTable';

type Params = {
  readonly sessionId: SessionId;
  readonly phase: ReviewRunPhase;
  readonly threadId: string;
};

export const reviewRunAgentOf = ({ sessionId, phase, threadId }: Params): Agent =>
  anAgent({
    id: brandId<AgentId>({ value: 'agent-comment-run' }),
    sessionId,
    ordinal: 3,
    name: 'Fix the webhook review',
    sourceKind: 'comment_run',
    sourceThreadIds: phase === 'joinable' ? ['PRRT_thread_already_running'] : [threadId],
    mountId: brandId<MountId>({ value: 'mount-s2' }),
    status: phase === 'finished' ? 'completed' : 'running',
    outputSummary:
      phase === 'finished' ? 'Capped the retry loop and added a replay test.' : undefined,
  });
