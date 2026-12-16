import { Button } from '@goodboy/ui';
import type { Plan } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { isSpokenControlOn } from '../../isSpokenControlOn';
import { planProgressOf } from '../../planProgressOf';
import { useIsLongRun } from '../../hooks/useIsLongRun';
import { PlanStepItem } from './PlanStepItem';

type Props = {
  readonly plan: Plan;
  readonly ports: VoicePorts;
  readonly isUndone: boolean;
  readonly isCompact: boolean;
};

export const PlanView = ({ plan, ports, isUndone, isCompact }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const isSpoken = isSpokenControlOn({ commands: ports.commands });
  const runningStep = plan.steps.find((step) => step.status === 'running');
  const isLongRun = useIsLongRun({
    runKey: runningStep === undefined ? null : `${plan.id}:${runningStep.index}`,
  });
  const canStop = plan.status === 'running' && (!isCompact || isLongRun);
  return (
    <section aria-label={NAMES.whatIUnderstood} className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center gap-tight">
        {isCompact ? (
          <p className="flex-1 text-meta text-faint-foreground">{NAMES.whatIUnderstood}</p>
        ) : (
          <h2 className="flex-1 text-heading text-foreground">{NAMES.whatIUnderstood}</h2>
        )}
        {isCompact ? null : (
          <span
            role="status"
            aria-live="polite"
            data-voice-note=""
            className="text-meta text-muted-foreground"
          >
            {isUndone ? 'Undone' : planProgressOf({ plan })}
          </span>
        )}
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
            shouldTakeFocus={!isCompact}
            isAnswerLive={!isCompact}
          />
        ))}
      </ol>
    </section>
  );
};
