import { NAMES } from '../../shared/utils/names';
import { isAgentStatusHalted, isAgentStatusSettled } from '@goodboy/core/workflows';
import type { Tone } from '@goodboy/ui';
import type {
  Agent,
  AgentId,
  OpenQuestion,
  WorkflowOrchestrationStopKind,
  WorkflowRun,
} from '@goodboy/types';
import { isRunHeldForPlan } from '../../store/slices/workflows/workflowPlanApproval';
import { OLDER_RUN_SENTENCE, ORCHESTRATOR_DECIDING_SENTENCE } from './orchestratorCopy';
import { isRunPaused } from './isRunPaused';
import { AGENT_KIND_META, classifyAgent, resolveRootAgent } from '../session/agent-kind';

type RoleParams = {
  readonly agent: Agent;
};

const roleOf = ({ agent }: RoleParams): string =>
  AGENT_KIND_META[classifyAgent({ agent, override: null })].noun;

export type OrchestratorPhase =
  | 'deciding'
  | 'paused'
  | 'stopping'
  | 'waiting'
  | 'automatic'
  | 'ready-first'
  | 'ready-mid'
  | 'needs-answer'
  | 'paused-budget'
  | 'blocked'
  | 'needs-approval'
  | 'plan-approval'
  | 'plan-revising'
  | 'plan-question'
  | 'failed'
  | 'step-failed'
  | 'stopped'
  | 'done';

export type OrchestratorState = {
  readonly phase: OrchestratorPhase;
  readonly tone: Tone;
  readonly sentence: string;
  readonly detail: string | null;
  readonly waitingOnAgentId: AgentId | null;
  readonly haltedStepNumber: number | null;
};

export type PlanSignal =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'revising' }>
  | Readonly<{ kind: 'question'; question: Pick<OpenQuestion, 'text'> }>;

export const NO_PLAN_SIGNAL: PlanSignal = { kind: 'none' };

type Params = {
  readonly run: WorkflowRun;
  readonly agents: ReadonlyArray<Agent>;
  readonly isOrchestrating: boolean;
  readonly hasOpenQuestions: boolean;
  readonly question?: Pick<OpenQuestion, 'createdByAgentId'> | null;
  readonly costUsd?: number;
  readonly plan?: PlanSignal;
};

type StopPresentation = {
  readonly phase: OrchestratorPhase;
  readonly tone: Tone;
  readonly sentence: string;
  readonly showsMessage: boolean;
};

const PAUSED_FOR_ANSWER = NAMES.needsYou;

const STOP_PRESENTATION: Record<WorkflowOrchestrationStopKind, StopPresentation> = {
  budget: {
    phase: 'paused-budget',
    tone: 'warning',
    sentence: 'Paused at the limit',
    showsMessage: false,
  },
  failure: {
    phase: 'failed',
    tone: 'danger',
    sentence: 'Last decision failed',
    showsMessage: true,
  },
  questions: {
    phase: 'needs-answer',
    tone: 'warning',
    sentence: PAUSED_FOR_ANSWER,
    showsMessage: false,
  },
  operator: {
    phase: 'stopped',
    tone: 'warning',
    sentence: 'Stopped by you · what the steps wrote is kept',
    showsMessage: true,
  },
  closed: {
    phase: 'done',
    tone: 'neutral',
    sentence: 'Closed by you',
    showsMessage: false,
  },
  retired: {
    phase: 'done',
    tone: 'neutral',
    sentence: OLDER_RUN_SENTENCE,
    showsMessage: true,
  },
  'needs-approval': {
    phase: 'needs-approval',
    tone: 'warning',
    sentence: 'Needs approval',
    showsMessage: true,
  },
  'plan-approval': {
    phase: 'plan-approval',
    tone: 'warning',
    sentence: NAMES.needsApproval,
    showsMessage: false,
  },
  paused: {
    phase: 'paused',
    tone: 'warning',
    sentence: 'Paused by you',
    showsMessage: false,
  },
  'preset-change': {
    phase: 'needs-approval',
    tone: 'warning',
    sentence: 'Needs you',
    showsMessage: true,
  },
};

type PausedParams = {
  readonly ordered: ReadonlyArray<Agent>;
};

const pausedDetail = ({ ordered }: PausedParams): string => {
  const running = ordered.find((agent) => agent.status === 'running');
  if (running != null) {
    return `${running.name} finishes its turn. Nothing new starts until you continue. The pause survives a restart.`;
  }
  const next = ordered.find((agent) => agent.status === 'pending');
  if (next != null) {
    return `Nothing new starts until you continue. Next: ${next.name}.`;
  }
  return 'Nothing new starts until you continue.';
};

const OPERATOR_STOP_IN_FLIGHT: StopPresentation = {
  phase: 'stopping',
  tone: 'warning',
  sentence: 'Stopping · waiting for the decision already in flight',
  showsMessage: false,
};

const UNKNOWN_STOP: StopPresentation = {
  phase: 'failed',
  tone: 'danger',
  sentence: 'Stopped.',
  showsMessage: true,
};

const UNKNOWN_STOP_WITHOUT_REASON = 'Stopped. No reason given.';

const PLAN_REVISING_SENTENCE = 'The planner is revising the plan';

const WHITESPACE = /\s+/g;

const planQuestionSentence = ({ text }: Pick<OpenQuestion, 'text'>): string =>
  `The planner asked: ${text.replace(WHITESPACE, ' ').trim()}`;

type AskerParams = {
  readonly ordered: ReadonlyArray<Agent>;
  readonly askerId: AgentId | null | undefined;
};

type Asker = {
  readonly agent: Agent;
  readonly stepNumber: number;
};

const askerOf = ({ ordered, askerId }: AskerParams): Asker | null => {
  const agent = askerId == null ? undefined : ordered.find((candidate) => candidate.id === askerId);
  if (agent === undefined) {
    return null;
  }
  const root = resolveRootAgent({ agents: ordered, agentId: agent.id });
  const roots = ordered.filter((candidate) => candidate.parentAgentId == null);
  const rootIndex = roots.findIndex((candidate) => candidate.id === root?.id);
  return rootIndex < 0 ? null : { agent, stepNumber: rootIndex + 1 };
};

export const resolveOrchestratorState = ({
  run,
  agents,
  isOrchestrating,
  hasOpenQuestions,
  question = null,
  plan = NO_PLAN_SIGNAL,
}: Params): OrchestratorState => {
  const ordered = [...agents].sort((left, right) => left.ordinal - right.ordinal);
  const doneCount = ordered.filter((agent) =>
    isAgentStatusSettled({ status: agent.status }),
  ).length;
  const base = { detail: null, waitingOnAgentId: null, haltedStepNumber: null };

  if (isOrchestrating && run.orchestrationStop?.kind === 'operator') {
    return {
      ...base,
      phase: OPERATOR_STOP_IN_FLIGHT.phase,
      tone: OPERATOR_STOP_IN_FLIGHT.tone,
      sentence: OPERATOR_STOP_IN_FLIGHT.sentence,
    };
  }
  const endingIndex =
    run.orchestrationStop?.kind === 'operator'
      ? ordered.findIndex((agent) => agent.status === 'running')
      : -1;
  if (endingIndex >= 0) {
    return {
      ...base,
      phase: OPERATOR_STOP_IN_FLIGHT.phase,
      tone: OPERATOR_STOP_IN_FLIGHT.tone,
      sentence: `Stopping · Step ${endingIndex + 1} is ending its work`,
    };
  }
  if (isRunPaused({ run })) {
    return {
      ...base,
      phase: STOP_PRESENTATION.paused.phase,
      tone: STOP_PRESENTATION.paused.tone,
      sentence: STOP_PRESENTATION.paused.sentence,
      detail: pausedDetail({ ordered }),
    };
  }
  if (isOrchestrating) {
    return {
      ...base,
      phase: 'deciding',
      tone: 'info',
      sentence: ORCHESTRATOR_DECIDING_SENTENCE,
    };
  }
  if (run.orchestrationStop?.kind === 'closed') {
    return {
      ...base,
      phase: STOP_PRESENTATION.closed.phase,
      tone: STOP_PRESENTATION.closed.tone,
      sentence: STOP_PRESENTATION.closed.sentence,
    };
  }
  if (run.orchestrationStop?.kind === 'retired') {
    return {
      ...base,
      phase: STOP_PRESENTATION.retired.phase,
      tone: STOP_PRESENTATION.retired.tone,
      sentence: STOP_PRESENTATION.retired.sentence,
      detail: run.orchestrationStop.message,
    };
  }
  if (run.orchestrationOutcome === 'done') {
    return { ...base, phase: 'done', tone: 'success', sentence: 'Done' };
  }
  if (run.orchestrationOutcome === 'blocked') {
    return {
      ...base,
      phase: 'blocked',
      tone: 'warning',
      sentence: 'Needs you',
    };
  }
  if (isRunHeldForPlan({ run }) && plan.kind === 'question') {
    return {
      ...base,
      phase: 'plan-question',
      tone: 'warning',
      sentence: planQuestionSentence(plan.question),
    };
  }
  if (isRunHeldForPlan({ run }) && plan.kind === 'revising') {
    return {
      ...base,
      phase: 'plan-revising',
      tone: 'info',
      sentence: PLAN_REVISING_SENTENCE,
    };
  }
  const stop = run.orchestrationStop;
  if (hasOpenQuestions && (stop == null || stop.kind === 'questions')) {
    const asker = askerOf({ ordered, askerId: question?.createdByAgentId });
    return {
      ...base,
      phase: 'needs-answer',
      tone: 'warning',
      sentence:
        asker === null ? PAUSED_FOR_ANSWER : `Waiting for your answer on step ${asker.stepNumber}`,
      waitingOnAgentId: asker?.agent.status === 'running' ? asker.agent.id : null,
    };
  }
  const isAnsweredQuestionStop = stop?.kind === 'questions' && hasOpenQuestions === false;
  if (stop != null && isAnsweredQuestionStop === false) {
    const known: StopPresentation | undefined = STOP_PRESENTATION[stop.kind];
    const presentation = known ?? UNKNOWN_STOP;
    const isSpendStop = stop.kind === 'budget' && stop.message.startsWith('Paused at the ');
    const isUnknownWithoutReason = known === undefined && stop.message.trim() === '';
    const stopSentence = isUnknownWithoutReason
      ? UNKNOWN_STOP_WITHOUT_REASON
      : presentation.sentence;
    return {
      ...base,
      phase: presentation.phase,
      tone: presentation.tone,
      sentence: isSpendStop ? stop.message : stopSentence,
      detail: presentation.showsMessage ? stop.message : null,
    };
  }
  const runningIndex = ordered.findIndex((agent) => agent.status === 'running');
  if (runningIndex >= 0) {
    const agent = ordered[runningIndex]!;
    return {
      ...base,
      phase: 'waiting',
      tone: 'neutral',
      sentence: `Step ${runningIndex + 1} is running: ${roleOf({ agent })}`,
      waitingOnAgentId: agent.id,
    };
  }
  const haltedIndex = ordered.findIndex((agent) => isAgentStatusHalted({ status: agent.status }));
  if (haltedIndex >= 0) {
    const isBlocked = ordered[haltedIndex]?.status === 'blocked';
    return {
      ...base,
      phase: 'step-failed',
      tone: 'neutral',
      haltedStepNumber: haltedIndex + 1,
      sentence: `Paused on ${isBlocked ? 'blocked' : 'failed'} step ${haltedIndex + 1}`,
    };
  }
  const stoppedIndex = ordered.findIndex((agent) => agent.status === 'stopped');
  if (stoppedIndex >= 0) {
    const agent = ordered[stoppedIndex]!;
    const by = agent.stoppedBy === 'app' ? 'by restart' : 'by you';
    return {
      ...base,
      phase: 'waiting',
      tone: 'neutral',
      sentence: `Step ${stoppedIndex + 1} stopped ${by} · ${roleOf({ agent })}`,
    };
  }
  const pendingIndex = ordered.findIndex((agent) => agent.status === 'pending');
  if (pendingIndex >= 0) {
    const agent = ordered[pendingIndex]!;
    return {
      ...base,
      phase: 'waiting',
      tone: 'neutral',
      sentence: `Step ${pendingIndex + 1} starts next: ${roleOf({ agent })}`,
    };
  }
  if (run.autoRun) {
    return {
      ...base,
      phase: 'automatic',
      tone: 'info',
      sentence: 'Continuing',
    };
  }
  if (ordered.length === 0) {
    return {
      ...base,
      phase: 'ready-first',
      tone: 'neutral',
      sentence: 'Ready to plan the first step',
    };
  }
  if (run.autoRun === false) {
    return {
      ...base,
      phase: 'ready-mid',
      tone: 'neutral',
      sentence: 'Ready',
    };
  }
  return {
    ...base,
    phase: 'ready-mid',
    tone: 'neutral',
    sentence: `Step ${doneCount} done · ready to continue`,
  };
};
