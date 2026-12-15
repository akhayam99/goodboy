import { Button } from '@goodboy/ui';
import type { Plan, PlanStep } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { ClarifyBlock } from './ClarifyBlock';
import { ConfirmCard } from './ConfirmCard';
import { StepRow } from './StepRow';

type Props = {
  readonly plan: Plan;
  readonly step: PlanStep;
  readonly ports: VoicePorts;
};

type MetaParams = {
  readonly step: PlanStep;
  readonly ports: VoicePorts;
};

const metaOf = ({ step, ports }: MetaParams): string | null => {
  if (step.status === 'failed' && step.reason !== null) {
    return step.reason;
  }
  return ports.commands.find((command) => command.id === step.commandId)?.area ?? null;
};

export const PlanStepItem = ({ plan, step, ports }: Props) => {
  const target = { planId: plan.id, stepIndex: step.index };
  const pending = step.status === 'needs' ? step.pending : null;
  const retry =
    step.status === 'failed' ? (
      <Button
        variant="quiet"
        size="sm"
        aria-label={NAMES.retryVoiceStep}
        onClick={() => void useAppStore.getState().retryStep(target)}
      >
        Retry
      </Button>
    ) : null;
  return (
    <StepRow step={step} meta={metaOf({ step, ports })} action={retry}>
      {pending?.kind === 'clarify' ? (
        <ClarifyBlock
          clarify={pending}
          onPick={(candidateIndex) =>
            void useAppStore.getState().pickCandidate({ ...target, candidateIndex })
          }
        />
      ) : null}
      {pending?.kind === 'confirm' ? (
        <ConfirmCard
          confirm={pending}
          onConfirm={() => void useAppStore.getState().confirmStep(target)}
          onCancel={() => void useAppStore.getState().cancelPlan({ planId: plan.id })}
        />
      ) : null}
    </StepRow>
  );
};
