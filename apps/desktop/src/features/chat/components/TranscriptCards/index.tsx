import type { RetryRunParams } from '../../retryRun';
import { memo, type ReactNode } from 'react';
import type { AgentId, IsoDateTime, ProviderRunId, SessionId } from '@goodboy/types';
import type { TranscriptItem } from '../../utils/transcript-items';
import { transcriptItemEqual } from '../../utils/transcriptItemEqual';
import { countPerf } from '../../../../shared/lib/countPerf';
import { PERF_COUNT_NAMES } from '../../../../shared/lib/perfCountNames';
import type { PermissionState } from '../../utils/toolStatus';
import type { TurnOutcome } from '../../utils/turnOutcome';
import { ArtifactBlockCard } from '../ArtifactBlockCard';
import { ArtifactCaptureNoticeCard } from '../ArtifactCaptureNoticeCard';
import { AuthRequiredCallout } from '../AuthRequiredCallout';
import { CliTooOldNotice } from '../CliTooOldNotice';
import { SkillInvocationCard } from '../SkillInvocationCard';
import { PhaseTransitionCard } from '../PhaseTransitionCard';
import { OrchestratorDecisionCard } from '../OrchestratorDecisionCard';
import { HandoffBlock } from '../HandoffBlock';
import {
  PermissionDecisionCard,
  PermissionRecordLine,
  PermissionRequestCard,
} from '../../../permissions/permissionSurfaces';
import { ToolCallCard } from '../ToolCallCard';
import { TranscriptUsage } from './TranscriptUsage';
import { AssistantText } from './AssistantText';
import { LeadEditCard } from '../LeadEditCard';
import { DecisionNoteRow } from './DecisionNoteRow';
import { MemoryNoteRow } from './MemoryNoteRow';
import { ProviderMovedRow } from './ProviderMovedRow';
import { StoppedProcessesLine } from './StoppedProcessesLine';
import { TranscriptErrorRow } from './TranscriptErrorRow';
import { FileEditBlock } from './FileEditBlock';
import { UserText } from '../../UserText';
import type { ErrorDock } from './errorDock';

type TranscriptCardProps = {
  readonly item: TranscriptItem;
  readonly sessionId?: SessionId | null;
  readonly agentId?: AgentId | null;
  readonly workingDir?: string | null;
  readonly onRefreshAuth?: () => void;
  readonly onOpenDiff?: (filePath: string) => void;
  readonly onRetryRun?: (params: RetryRunParams) => void;
  readonly retryingRunId?: ProviderRunId | null;
  readonly activeRunId?: ProviderRunId | null;
  readonly errorDock?: ErrorDock | null;
  readonly planVersion?: number | null;
  readonly permission?: PermissionState;
  readonly turnOutcome?: TurnOutcome;
  readonly turnStartedAt?: IsoDateTime | null;
  readonly isReadOnly?: boolean;
  readonly clampLines?: number;
  readonly turn?: number | null;
  readonly isFooterHidden?: boolean;
};

const TranscriptCardImpl = ({
  item,
  sessionId = null,
  agentId = null,
  workingDir = null,
  onRefreshAuth,
  onOpenDiff,
  onRetryRun,
  retryingRunId = null,
  activeRunId,
  planVersion = null,
  permission,
  turnOutcome,
  turnStartedAt,
  isReadOnly = false,
  clampLines,
  errorDock = null,
  turn = null,
  isFooterHidden = false,
}: TranscriptCardProps): ReactNode => {
  countPerf({ name: PERF_COUNT_NAMES.chatRowDrawn, detail: item.key });
  switch (item.kind) {
    case 'user_text':
      return (
        <UserText
          text={item.text}
          at={item.at}
          attachments={item.attachments}
          sentVia={item.sentVia}
          workingDir={workingDir}
          sessionId={sessionId}
          agentId={agentId}
        />
      );
    case 'auto_delivery':
      return null;
    case 'handoff':
      return (
        <HandoffBlock item={item} sessionId={sessionId} agentId={agentId} workingDir={workingDir} />
      );
    case 'assistant_text':
      return (
        <AssistantText
          {...(clampLines !== undefined && { clampLines })}
          text={item.text}
          sessionId={sessionId}
          agentId={agentId}
          runId={item.runId ?? null}
          itemKey={item.key}
          isComplete={item.runId == null || item.runId !== activeRunId}
          workingDir={workingDir}
        />
      );
    case 'artifact_block':
      return (
        <ArtifactBlockCard
          item={item}
          sessionId={sessionId}
          agentId={agentId}
          planVersion={planVersion}
        />
      );
    case 'tool_call':
      return (
        <ToolCallCard
          item={item}
          activeRunId={activeRunId}
          permission={permission}
          sessionId={sessionId}
          agentId={agentId}
          workingDir={workingDir}
        />
      );
    case 'file_edit':
      return (
        <FileEditBlock
          path={item.path}
          editType={item.editType}
          workingDir={workingDir}
          onOpenDiff={onOpenDiff}
        />
      );
    case 'usage':
      return (
        <TranscriptUsage
          item={item}
          sessionId={sessionId}
          agentId={agentId}
          outcome={turnOutcome}
          startedAt={turnStartedAt}
          isFooterHidden={isFooterHidden}
        />
      );
    case 'error': {
      const errorRunId = item.runId;
      return (
        <TranscriptErrorRow
          isReadOnly={isReadOnly}
          message={item.message}
          runId={errorRunId ?? null}
          sessionId={sessionId}
          agentId={agentId}
          failedToolUseId={item.failedToolUseId ?? null}
          mountId={item.mountId ?? null}
          turn={turn}
          onRetry={
            item.retryable === true && errorRunId != null && onRetryRun != null
              ? () => onRetryRun({ runId: errorRunId, model: null })
              : undefined
          }
          isRetrying={item.runId != null && retryingRunId != null && item.runId === retryingRunId}
          isRecordOnly={errorDock != null}
          dockRunId={errorDock?.runId ?? null}
        />
      );
    }
    case 'decision_note':
      return item.isAboutMemory === true ? (
        <MemoryNoteRow
          message={item.message}
          sessionId={sessionId ?? null}
          agentId={agentId ?? null}
        />
      ) : (
        <DecisionNoteRow message={item.message} />
      );
    case 'lead_edit':
      return <LeadEditCard item={item} sessionId={sessionId ?? null} agentId={agentId ?? null} />;
    case 'processes_stopped':
      return <StoppedProcessesLine stopped={item.stopped} />;
    case 'artifact_capture_failed':
      return <ArtifactCaptureNoticeCard item={item} sessionId={sessionId} agentId={agentId} />;
    case 'auth_required':
      return (
        <AuthRequiredCallout
          providerId={item.providerId}
          identity={item.identity}
          onRefresh={onRefreshAuth ?? (() => undefined)}
        />
      );
    case 'provider_moved':
      return <ProviderMovedRow item={item} onRefreshAuth={onRefreshAuth ?? (() => undefined)} />;
    case 'cli_too_old':
      return (
        <CliTooOldNotice
          payload={item.payload}
          runId={item.runId ?? null}
          onRetryRun={onRetryRun}
          isRetrying={item.runId != null && retryingRunId === item.runId}
        />
      );
    case 'skill_invocation':
      return <SkillInvocationCard item={item} />;
    case 'step_transition':
      return <PhaseTransitionCard item={item} />;
    case 'orchestrator_decision':
      return <OrchestratorDecisionCard item={item} />;
    case 'oq_answer':
      return null;
    case 'done':
      return null;
    case 'permission_request':
      return <PermissionRequestCard item={item} sessionId={sessionId} agentId={agentId} />;
    case 'permission_decision':
      return item.isRecordLine === true ? (
        <PermissionRecordLine item={item} sessionId={sessionId} agentId={agentId} />
      ) : (
        <PermissionDecisionCard item={item} sessionId={sessionId} agentId={agentId} />
      );
    default: {
      const exhaustive: never = item;
      return exhaustive;
    }
  }
};

export const TranscriptCard = memo(
  TranscriptCardImpl,
  (prev, next) =>
    transcriptItemEqual({ previous: prev.item, next: next.item }) &&
    prev.sessionId === next.sessionId &&
    prev.agentId === next.agentId &&
    prev.workingDir === next.workingDir &&
    prev.onRefreshAuth === next.onRefreshAuth &&
    prev.onOpenDiff === next.onOpenDiff &&
    prev.onRetryRun === next.onRetryRun &&
    prev.retryingRunId === next.retryingRunId &&
    prev.activeRunId === next.activeRunId &&
    prev.errorDock === next.errorDock &&
    prev.planVersion === next.planVersion &&
    prev.permission?.requested === next.permission?.requested &&
    prev.permission?.decision === next.permission?.decision &&
    prev.turnOutcome === next.turnOutcome &&
    prev.turnStartedAt === next.turnStartedAt &&
    prev.isReadOnly === next.isReadOnly &&
    prev.clampLines === next.clampLines &&
    prev.turn === next.turn &&
    prev.isFooterHidden === next.isFooterHidden,
);
