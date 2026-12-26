import type { Agent, TurnEvent, WorkflowRunId } from '@goodboy/types';
import { fullTranscriptOf } from '../../store/slices/transcripts/fullTranscriptOf';
import type { AppStore } from '../../store/store';
import { REPORT_CONTEXT_LIMITS } from '../reports/buildReportContext';
import { WIREFRAME_CONTEXT_LIMITS } from '../wireframes/buildWireframeContext';

const EVIDENCE_AGENTS = Math.max(REPORT_CONTEXT_LIMITS.agents, WIREFRAME_CONTEXT_LIMITS.agents);

type Params = {
  readonly state: AppStore;
  readonly agents: ReadonlyArray<Agent>;
  readonly workflowRunId: WorkflowRunId | null;
};

export const evidenceTranscriptsOf = async ({
  state,
  agents,
  workflowRunId,
}: Params): Promise<Readonly<Record<string, ReadonlyArray<TurnEvent>>>> => {
  const read = await Promise.all(
    agents
      .filter((agent) => workflowRunId === null || agent.workflowRunId === workflowRunId)
      .sort((left, right) => left.ordinal - right.ordinal)
      .slice(-EVIDENCE_AGENTS)
      .map(
        async (agent) =>
          [agent.id, await fullTranscriptOf({ get: () => state, agentId: agent.id })] as const,
      ),
  );
  return { ...state.transcripts, ...Object.fromEntries(read) };
};
