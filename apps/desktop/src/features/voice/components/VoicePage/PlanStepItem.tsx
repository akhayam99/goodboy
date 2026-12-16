import { useMemo } from 'react';
import { Button } from '@goodboy/ui';
import type { Plan, PlanStep } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { riskOf } from '../../../commands/riskOf';
import { CONFIRM_EXPIRED } from '../../confirmExpired';
import { commandLabelOf } from '../../commandLabelOf';
import { stepTargetOf } from '../../stepTargetOf';
import { AnswerCard } from '../AnswerCard';
import { ClarifyBlock } from './ClarifyBlock';
import { ConfirmCard } from './ConfirmCard';
import { StepRow } from './StepRow';

type Props = {
  readonly plan: Plan;
  readonly step: PlanStep;
  readonly ports: VoicePorts;
  readonly isSpoken: boolean;
  readonly shouldTakeFocus: boolean;
  readonly isAnswerLive?: boolean;
};

export const PlanStepItem = ({
  plan,
  step,
  ports,
  isSpoken,
  shouldTakeFocus,
  isAnswerLive = false,
}: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const target = { planId: plan.id, stepIndex: step.index };
  const retryKey = `${plan.id}:${step.index}`;
  const pending = step.status === 'needs' ? step.pending : null;
  const command = ports.commands.find((candidate) => candidate.id === step.commandId);
  const said = step.describe ?? (command === undefined ? '' : commandLabelOf({ command }));
  const text = (step.fromEarlier?.length ?? 0) > 0 ? `${said} (from earlier)` : said;
  const detail = useMemo(
    () => stepTargetOf({ step, command, state: useAppStore.getState(), now: Date.now() }),
    [step, command],
  );
  const outcome = step.status === 'done' ? step.outcome : null;
  const answer = outcome !== null && outcome.isOk ? (outcome.answer ?? null) : null;
  const meta =
    (step.status === 'failed' || step.reason === CONFIRM_EXPIRED) && step.reason !== null
      ? step.reason
      : detail;
  const retry =
    step.status === 'failed' ? (
      <Button
        variant="quiet"
        size="sm"
        aria-label={NAMES.retryVoiceStep}
        isBusy={pendingKeys.has(retryKey)}
        onClick={() => {
          void run({
            key: retryKey,
            failureTitle: NAMES.retryVoiceStep,
            task: () => useAppStore.getState().retryStep(target),
          });
        }}
      >
        Retry
      </Button>
    ) : null;
  return (
    <StepRow step={step} text={text} meta={meta} action={retry}>
      {answer === null ? null : (
        <AnswerCard
          answer={answer}
          planId={plan.id}
          stepIndex={step.index}
          ports={ports}
          isLive={isAnswerLive}
        />
      )}
      {pending?.kind === 'clarify' ? (
        <ClarifyBlock
          clarify={pending}
          isSpoken={isSpoken}
          shouldTakeFocus={shouldTakeFocus}
          onPick={(candidateIndex) =>
            void useAppStore.getState().pickCandidate({ ...target, candidateIndex })
          }
        />
      ) : null}
      {pending?.kind === 'confirm' ? (
        <ConfirmCard
          planId={plan.id}
          stepIndex={step.index}
          confirm={pending}
          isStrict={command !== undefined && riskOf({ command }) === 'confirm'}
          isSpoken={isSpoken}
          shouldTakeFocus={shouldTakeFocus}
          onConfirm={() => void useAppStore.getState().confirmStep(target)}
          onCancel={() => void useAppStore.getState().cancelPlan({ planId: plan.id })}
        />
      ) : null}
    </StepRow>
  );
};
