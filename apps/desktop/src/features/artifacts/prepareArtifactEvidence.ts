import { runsForWorkflowRun } from '@goodboy/core/workflows';
import type { AgentId, IsoDateTime, MountId, Session, WorkflowRunId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { collectReportDiffEvidence } from '../reports/collectReportDiffEvidence';
import type { ReportScoutEvidence, ReportType } from '../reports/reportTypes';
import type { DesignEvidence } from '../wireframes/collectDesignProfile';
import { collectWireframeDesignProfile } from '../wireframes/collectWireframeDesignProfile';
import { describeDesignProfile } from '../wireframes/describeDesignProfile';
import { hasDesignEvidence } from '../wireframes/hasDesignEvidence';
import type { WireframeFidelity } from '../wireframes/wireframeFidelity';
import type { WireframeScoutPlan } from '../wireframes/wireframeScoutPlan';
import type { WireframeTarget } from '../wireframes/wireframeTarget';
import type { ArtifactAttachment } from './artifactAttachments';
import { artifactEvidenceInventory, type RecordArtifactProvenanceArgs } from './artifactProvenance';
import { readArtifactEvidenceAgents } from './readArtifactEvidenceAgents';
import { sessionGoalText } from './sessionGoalText';

type Params = Readonly<{
  get: () => AppStore;
  session: Session;
  workflowRunId: WorkflowRunId | null;
  brief: string | null;
  attachments: ReadonlyArray<ArtifactAttachment>;
  mountIds: ReadonlyArray<MountId>;
  executingAgentId: AgentId | null;
}> &
  (
    | Readonly<{ kind: 'report'; reportType: ReportType; scouts?: ReportScoutEvidence | null }>
    | Readonly<{
        kind: 'wireframe';
        fidelity: WireframeFidelity;
        target: WireframeTarget;
        scoutPlan?: WireframeScoutPlan | null;
        scoutSection?: string | null;
      }>
  );

type PreparedEvidence = Readonly<{
  text: string;
  provenance: Omit<RecordArtifactProvenanceArgs, 'agentId' | 'executingWorkflowRunId'>;
}>;

export const prepareArtifactEvidence = async ({
  get,
  session,
  workflowRunId,
  brief,
  attachments,
  mountIds,
  executingAgentId,
  ...choice
}: Params): Promise<PreparedEvidence> => {
  const state = get();
  const sessionId = session.id;
  const artifacts = state.sessionArtifacts?.[sessionId] ?? [];
  const slots = await state.ensureSessionSlots(sessionId);
  const goal = sessionGoalText({ slots, session });
  if (choice.kind === 'report') {
    const { buildReportContext, REPORT_CONTEXT_LIMITS } =
      await import('../reports/buildReportContext');
    const { agents, transcripts } = await readArtifactEvidenceAgents({
      get,
      sessionId,
      workflowRunId,
      executingAgentId,
      quotedAgents: REPORT_CONTEXT_LIMITS.agents,
    });
    const diff = await collectReportDiffEvidence({ state, sessionId, mountIds });
    const context = buildReportContext({
      reportType: choice.reportType,
      brief,
      attachments,
      session,
      goal,
      agents,
      transcripts,
      artifacts,
      events: state.sessionEvents?.[sessionId] ?? [],
      scriptRuns: state.scriptRuns?.[sessionId] ?? {},
      diff: diff.evidence,
      diffUnavailableReason: diff.reason,
      scouts: choice.scouts ?? null,
      workflowRunId,
      capturedAt: new Date().toISOString() as IsoDateTime,
    });
    return {
      text: context.text,
      provenance: {
        sessionId,
        kind: choice.kind,
        brief,
        evidence: artifactEvidenceInventory({
          sourceIds: context.sourceIds,
          session,
          agents,
          artifacts,
          sourceWorkflowRunId: workflowRunId,
        }),
        omissions: context.truncations,
        designProfileSummary: null,
        hasDesignEvidence: false,
        phase: 'producing',
        scoutPlan: [],
        mountIds,
        target: null,
        deadlineAt: null,
        sourceWorkflowRunId: workflowRunId,
      },
    };
  }
  const { buildWireframeContext, WIREFRAME_CONTEXT_LIMITS } =
    await import('../wireframes/buildWireframeContext');
  const { agents, transcripts } = await readArtifactEvidenceAgents({
    get,
    sessionId,
    workflowRunId,
    executingAgentId,
    quotedAgents: WIREFRAME_CONTEXT_LIMITS.agents,
  });
  const designEvidence: DesignEvidence =
    choice.fidelity === 'high'
      ? await collectWireframeDesignProfile({ state, sessionId, mountIds })
      : { source: 'none' };
  const context = buildWireframeContext({
    fidelity: choice.fidelity,
    target: choice.target,
    brief,
    attachments,
    session,
    goal,
    agents: workflowRunId === null ? agents : runsForWorkflowRun(agents, workflowRunId),
    transcripts,
    artifacts,
    designEvidence,
    scoutPlan: choice.scoutPlan ?? null,
    scoutSection: choice.scoutSection ?? null,
    capturedAt: new Date().toISOString() as IsoDateTime,
  });
  return {
    text: context.text,
    provenance: {
      sessionId,
      kind: choice.kind,
      brief,
      evidence: artifactEvidenceInventory({
        sourceIds: context.sourceIds,
        session,
        agents,
        artifacts,
        sourceWorkflowRunId: workflowRunId,
      }),
      omissions: context.truncations,
      designProfileSummary:
        designEvidence.source === 'none'
          ? null
          : describeDesignProfile({ profile: designEvidence.profile }),
      hasDesignEvidence:
        designEvidence.source !== 'none' && hasDesignEvidence({ profile: designEvidence.profile }),
      phase: 'producing',
      scoutPlan: [],
      mountIds,
      target: choice.target,
      deadlineAt: null,
      sourceWorkflowRunId: workflowRunId,
    },
  };
};
