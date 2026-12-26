import type { Agent, AgentId, SessionId, TurnEvent, WorkflowRunId } from '@goodboy/types';
import { fullTranscriptOf } from '../../store/slices/transcripts/fullTranscriptOf';
import type { AppStore } from '../../store/store';
import { artifactEvidenceAgents } from './artifactEvidenceAgents';

type Transcripts = Readonly<Record<string, ReadonlyArray<TurnEvent>>>;

type Params = {
  readonly get: () => AppStore;
  readonly sessionId: SessionId;
  readonly workflowRunId: WorkflowRunId | null;
  readonly executingAgentId: AgentId | null;
  readonly quotedAgents: number;
};

type EvidenceAgents = {
  readonly agents: ReadonlyArray<Agent>;
  readonly transcripts: Transcripts;
};

export const readArtifactEvidenceAgents = async ({
  get,
  sessionId,
  workflowRunId,
  executingAgentId,
  quotedAgents,
}: Params): Promise<EvidenceAgents> => {
  const listed = [...(get().sessionPhaseRuns?.[sessionId] ?? [])].sort(
    (left, right) => left.ordinal - right.ordinal,
  );
  const newestFirst = listed
    .filter(
      (agent) =>
        agent.id !== executingAgentId &&
        (workflowRunId === null || agent.workflowRunId === workflowRunId),
    )
    .reverse();
  const read: Record<string, ReadonlyArray<TurnEvent>> = {};
  let quoted = 0;
  for (const agent of newestFirst) {
    if (quoted === quotedAgents) {
      break;
    }
    read[agent.id] = await fullTranscriptOf({ get, agentId: agent.id });
    quoted += artifactEvidenceAgents({
      agents: [agent],
      transcripts: read,
      executingAgentId,
    }).length;
  }
  const transcripts = { ...get().transcripts, ...read };
  return {
    agents: artifactEvidenceAgents({ agents: listed, transcripts, executingAgentId }),
    transcripts,
  };
};
