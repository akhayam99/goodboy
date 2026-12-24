import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import type { CardView } from '../../cardViewOf';

type Props = {
  readonly view: Extract<CardView, { readonly kind: 'confirm' }>;
};

export const ConfirmBody = ({ view }: Props) => (
  <div className="flex min-w-0 flex-col gap-default">
    <p className="line-clamp-3 text-prose text-foreground">{view.sentence}</p>
    <div className="flex min-w-0 items-center gap-tight">
      <Button
        variant="primary"
        intent={actionIntentOf({ verb: view.verb })}
        size="sm"
        onClick={() =>
          void useAppStore.getState().confirmStep({ planId: view.id, stepIndex: view.stepIndex })
        }
      >
        {view.verb}
      </Button>
      <Button
        variant="quiet"
        size="sm"
        aria-label={NAMES.cancelVoiceSteps}
        onClick={() => void useAppStore.getState().cancelPlan({ planId: view.id })}
      >
        Cancel
      </Button>
    </div>
  </div>
);
