import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { useState } from 'react';
import { Check, Play, RotateCcw, Undo2, type IconGlyph } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, Tooltip } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { useAppStore } from '../../../../../store';
import { openPlanDrawer } from '../../../../plans/openPlanDrawer';
import { cutStepIdOf } from '../../../../workflows/cutStepIdOf';
import type { RunPrimaryKind } from '../../../../workflows/runPrimaryOf';
import { useAnswerQuestion } from '../../../../workflows/useAnswerQuestion';
import { useApproveRunPlan } from '../../../../workflows/useApproveRunPlan';
import type { RunView } from '../useRunView';
import type { RunPrimaryVariant } from './RunPrimaryAction';

type RunButtonKind = Exclude<
  RunPrimaryKind,
  'start-run' | 'start-step' | 'open-step' | 'raise-cap' | 'needs-you'
>;

type Props = {
  readonly session: Session;
  readonly view: RunView;
  readonly kind: RunButtonKind;
  readonly label: string;
  readonly variant: RunPrimaryVariant;
};

type Spec = {
  readonly icon: IconGlyph;
  readonly hint: string;
  readonly failure: string;
  readonly run: () => void | Promise<void>;
};

export const RunPrimaryButton = ({ session, view, kind, label, variant }: Props) => {
  const sessionId = session.id;
  const runId = view.run.id;
  const [isBusy, setIsBusy] = useState(false);
  const approvePlan = useApproveRunPlan({ sessionId, runId });
  const answer = useAnswerQuestion({ sessionId });
  const reportError = useAppStore((state) => state.reportError);
  const resumeWorkflowRun = useAppStore((state) => state.resumeWorkflowRun);
  const retryWorkflowOrchestration = useAppStore((state) => state.retryWorkflowOrchestration);
  const orchestrateNextStep = useAppStore((state) => state.orchestrateNextStep);
  const continueStoppedAgent = useAppStore((state) => state.continueStoppedAgent);
  const cutStepId = useAppStore((state) =>
    cutStepIdOf({ agents: state.sessionPhaseRuns[sessionId] ?? [], workflowRunId: runId }),
  );
  const restoreWorkflow = useAppStore((state) => state.restoreWorkflow);
  const question = view.answerQuestion;
  const planId = view.plan?.id ?? null;
  const isPlanOpen = useAppStore(
    (state) =>
      planId !== null &&
      state.drawer?.kind === 'artifact-document' &&
      state.drawer.payload.artifactId === planId,
  );
  const isQuiet = kind === 'review-plan' && isPlanOpen;

  const specs: Record<RunButtonKind, Spec> = {
    'review-plan': {
      icon: CONCEPT_ICONS.plans,
      hint: 'Read the plan, comment on it or approve it',
      failure: "Couldn't open the plan",
      run: () => {
        if (view.plan !== null) {
          openPlanDrawer({ sessionId, planId: view.plan.id });
        }
      },
    },
    'approve-plan': {
      icon: Check,
      hint: 'Approve the plan and move the run on',
      failure: "Couldn't approve the plan",
      run: approvePlan,
    },
    answer: {
      icon: CONCEPT_ICONS.questions,
      hint: 'Open the question this run waits on',
      failure: "Couldn't open the question",
      run: () => {
        if (question !== null) {
          answer({ question });
        }
      },
    },
    resume: {
      icon: Play,
      hint: 'Start where the run left off',
      failure: "Couldn't continue the run",
      run: () => resumeWorkflowRun(sessionId, runId),
    },
    continue: {
      icon: Play,
      hint:
        cutStepId === null
          ? 'Clear the stop and ask for the next step'
          : 'Pick up the step you stopped, with what it wrote',
      failure: "Couldn't continue the run",
      run: () =>
        cutStepId === null
          ? retryWorkflowOrchestration(sessionId, runId)
          : continueStoppedAgent({ sessionId, agentId: cutStepId }),
    },
    retry: {
      icon: RotateCcw,
      hint: 'Ask the orchestrator for the next step again',
      failure: "Couldn't retry the run",
      run: () => retryWorkflowOrchestration(sessionId, runId),
    },
    'decide-next': {
      icon: CONCEPT_ICONS.orchestrator,
      hint: 'Ask the orchestrator to decide the next step',
      failure: "Couldn't ask for the next step",
      run: () => orchestrateNextStep(sessionId, runId),
    },
    restore: {
      icon: Undo2,
      hint: 'Restore this run',
      failure: "Couldn't restore the run",
      run: () => restoreWorkflow(sessionId, runId),
    },
  };
  const spec = specs[kind];
  const Icon = spec.icon;

  const press = async () => {
    if (isBusy) {
      return;
    }
    setIsBusy(true);
    try {
      await spec.run();
    } catch (error) {
      await reportError({ recovery: CHECK_STATE, title: spec.failure, error, sessionId });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Tooltip content={spec.hint} anchorClassName="shrink-0">
      <span className="inline-flex">
        <Button
          size="sm"
          variant={isQuiet ? 'quiet' : variant}
          data-demo-anchor={`run-${kind}`}
          isBusy={isBusy}
          onClick={() => void press()}
        >
          <Icon size={ICON_SIZE.control} aria-hidden />
          {label}
        </Button>
      </span>
    </Tooltip>
  );
};
