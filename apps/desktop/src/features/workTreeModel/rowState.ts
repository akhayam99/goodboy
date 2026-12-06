import type { Agent, AgentStoppedBy, OpenQuestion } from '@goodboy/types';
import { notFinishedKindOf } from '@goodboy/core/workflows';
import type { ReviewCommentState } from '../resolve/reviewCommentState';
import { isAgentClosedByUser } from '../session/agent-lifecycle';

export type RowPhase = 'queued' | 'running' | 'waiting' | 'failed' | 'done' | 'closed' | 'skipped';

export type RowStateReason =
  | { readonly kind: 'question'; readonly stepLabel: string | null }
  | { readonly kind: 'openQuestions' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'blocked' }
  | { readonly kind: 'noArtifact' }
  | { readonly kind: 'needsApproval' }
  | { readonly kind: 'stopped' }
  | { readonly kind: 'agentStopped'; readonly by: AgentStoppedBy; readonly isCutStep?: boolean }
  | { readonly kind: 'closed' }
  | { readonly kind: 'saved' }
  | { readonly kind: 'skipped' }
  | { readonly kind: 'notFinished' }
  | { readonly kind: 'didNotStart' }
  | { readonly kind: 'awaitingFirstMessage' }
  | { readonly kind: 'auto'; readonly word: string; readonly short: string }
  | {
      readonly kind: 'job';
      readonly title: string;
      readonly word: string;
      readonly isMuted: boolean;
    }
  | {
      readonly kind: 'review';
      readonly state: ReviewCommentState;
      readonly word: string;
      readonly runTitle?: string;
    };

export type RowAsk =
  | { readonly kind: 'answer'; readonly question: OpenQuestion | null }
  | { readonly kind: 'continue'; readonly agent: Agent }
  | { readonly kind: 'reviewComment' }
  | { readonly kind: 'groupChild' };

export type RowState = {
  readonly phase: RowPhase;
  readonly reason: RowStateReason | null;
  readonly ask: RowAsk | null;
};

export const DONE_ROW_STATE: RowState = { phase: 'done', reason: null, ask: null };

export const isRowNeedingYou = ({ state }: { readonly state: RowState }): boolean =>
  state.ask != null && state.ask.kind !== 'continue';

type AgentParams = {
  readonly agent: Agent;
  readonly isAsking: boolean;
  readonly question: OpenQuestion | null;
  readonly isMissingArtifact?: boolean;
};

export const isAwaitingFirstMessage = ({ agent }: { readonly agent: Agent }): boolean =>
  agent.stepId == null &&
  agent.workflowRunId == null &&
  agent.parentAgentId == null &&
  agent.startedAt == null &&
  agent.lastFinishedAt == null &&
  agent.kind !== 'resolver';

type CutStepParams = {
  readonly agent: Agent;
};

const isCutStep = ({ agent }: CutStepParams): boolean =>
  agent.stepId != null && agent.workflowRunId != null && agent.stoppedBy !== 'app';

export const resolveAgentRowState = ({
  agent,
  isAsking,
  question,
  isMissingArtifact = false,
}: AgentParams): RowState => {
  if (isAgentClosedByUser({ agent })) {
    return { phase: 'closed', reason: { kind: 'closed' }, ask: null };
  }
  if (agent.status === 'failed') {
    return { phase: 'failed', reason: { kind: 'failed' }, ask: null };
  }
  if (isAsking) {
    return {
      phase: 'waiting',
      reason: { kind: 'question', stepLabel: null },
      ask: { kind: 'answer', question },
    };
  }
  switch (agent.status) {
    case 'running':
      return { phase: 'running', reason: null, ask: null };
    case 'pending':
      return isAwaitingFirstMessage({ agent })
        ? { phase: 'queued', reason: { kind: 'awaitingFirstMessage' }, ask: null }
        : { phase: 'queued', reason: null, ask: null };
    case 'completed':
      return DONE_ROW_STATE;
    case 'skipped': {
      const notFinished = notFinishedKindOf({ agent });
      if (notFinished === null) {
        return { phase: 'skipped', reason: { kind: 'skipped' }, ask: null };
      }
      return {
        phase: 'skipped',
        reason: { kind: notFinished === 'stuck' ? 'notFinished' : 'didNotStart' },
        ask: null,
      };
    }
    case 'blocked':
      return {
        phase: 'waiting',
        reason: { kind: isMissingArtifact ? 'noArtifact' : 'blocked' },
        ask: null,
      };
    case 'stopped':
      return {
        phase: 'waiting',
        reason: {
          kind: 'agentStopped',
          by: agent.stoppedBy ?? 'you',
          ...(isCutStep({ agent }) && { isCutStep: true }),
        },
        ask: { kind: 'continue', agent },
      };
    default: {
      const exhaustive: never = agent.status;
      return exhaustive;
    }
  }
};
