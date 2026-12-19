import { Button } from '@goodboy/ui';
import type { Plan } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { isSpokenControlOn } from '../../isSpokenControlOn';
import { planProgressOf } from '../../planProgressOf';
import { PlanStepItem } from './PlanStepItem';

type Props = {
  readonly plan: Plan;
  readonly ports: VoicePorts;
  readonly isUndone: boolean;
};

export const PlanView = ({ plan, ports, isUndone }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const isSpoken = isSpokenControlOn({ commands: ports.commands });
  const canStop = plan.status === 'running';
  return (
    <section aria-label={NAMES.whatIUnderstood} className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center gap-tight">
        <h2 className="flex-1 text-heading text-foreground">{NAMES.whatIUnderstood}</h2>
        <span
          role="status"
          aria-live="polite"
          data-voice-note=""
          className="text-meta text-muted-foreground"
        >
          {isUndone ? 'Undone' : planProgressOf({ plan })}
        </span>
        {canStop ? (
          <Button
            variant="quiet"
            size="sm"
            intent={actionIntentOf({ verb: 'Stop' })}
            aria-label={NAMES.stopVoicePlan}
            isBusy={pendingKeys.has(plan.id)}
            onClick={() => {
              void run({
                key: plan.id,
                failureTitle: NAMES.stopVoicePlan,
                task: () => useAppStore.getState().cancelPlan({ planId: plan.id }),
              });
            }}
          >
            Stop
          </Button>
        ) : null}
      </div>
      <ol className="flex min-w-0 flex-col">
        {plan.steps.map((step) => (
          <PlanStepItem
            key={step.index}
            plan={plan}
            step={step}
            ports={ports}
            isSpoken={isSpoken}
            shouldTakeFocus
            isAnswerLive
          />
        ))}
      </ol>
    </section>
  );
};
