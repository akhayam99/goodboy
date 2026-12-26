import type { AgentId, IsoDateTime, ProviderId, ProviderRunId, SessionId } from '@goodboy/types';
import { planRestartResume, type RestartReason } from './planRestartResume';
import { withStepBoundary } from './kickoff';
import { throwIfRefused } from './refusal/throwIfRefused';
import type { GetFn } from './types';
import { fullTranscriptOf } from '../transcripts/fullTranscriptOf';
import { sessionById } from '../sessions/sessionIndex';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly reason: RestartReason;
};

type ResumeAfterRestartResult = 'resumed' | 'unresumable';

export const resumeAfterRestart = async ({
  get,
  sessionId,
  agentId,
  reason,
}: Params): Promise<ResumeAfterRestartResult> => {
  if (get().transcripts[agentId] === undefined) {
    await get().loadAgentTranscript(sessionId, agentId);
  }
  const transcript = await fullTranscriptOf({ get, agentId });
  const state = get();
  const session = sessionById(state.sessions, sessionId);
  const agent = (state.sessionPhaseRuns[sessionId] ?? []).find(
    (candidate) => candidate.id === agentId,
  );
  if (session === undefined || agent === undefined) {
    return 'unresumable';
  }
  const provider: ProviderId =
    agent.providerSessionProviderId ?? session.providerPreference.defaultProvider;
  const plan = planRestartResume({
    agent,
    provider,
    isProviderConnected: state.authResults?.[provider]?.state !== 'disconnected',
    transcript,
    reason,
  });
  if (plan.kind === 'unresumable') {
    return 'unresumable';
  }
  get().appendTurnEvent(agentId, sessionId, {
    kind: 'decision_note',
    runId: (agent.runId ?? `restart-${agentId}`) as ProviderRunId,
    message: plan.note,
    at: new Date().toISOString() as IsoDateTime,
  });
  const content =
    plan.mode === 'resend' ? plan.prompt : withStepBoundary({ agent, text: plan.prompt });
  throwIfRefused({
    result: await get().sendTurn({ sessionId, agentId, content, rowOrigin: 'continue' }),
  });
  return 'resumed';
};
