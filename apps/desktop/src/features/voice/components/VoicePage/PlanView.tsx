import { Button } from '@goodboy/ui';
import type { Plan } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { planProgressOf } from '../../planProgressOf';
import { PlanStepItem } from './PlanStepItem';

type Props = {
  readonly plan: Plan;
  readonly ports: VoicePorts;
  readonly canUndo: boolean;
  readonly isUndone: boolean;
};

export const PlanView = ({ plan, ports, canUndo, isUndone }: Props) => (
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
      {canUndo ? (
        <Button
          variant="quiet"
          size="sm"
          aria-label={NAMES.undoVoiceCommand}
          onClick={() => void useAppStore.getState().undoHistoryEntry({ entryId: plan.id, ports })}
        >
          Undo
        </Button>
      ) : null}
    </div>
    <ol className="flex min-w-0 flex-col">
      {plan.steps.map((step) => (
        <PlanStepItem key={step.index} plan={plan} step={step} ports={ports} />
      ))}
    </ol>
  </section>
);
