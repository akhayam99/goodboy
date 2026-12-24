import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import type { CardView } from '../../cardViewOf';
import { useConfirmExpiry } from '../../hooks/useConfirmExpiry';
import { useConfirmWait } from '../../hooks/useConfirmWait';
import { ConfirmLine } from './ConfirmLine';

type Props = {
  readonly view: Extract<CardView, { readonly kind: 'confirm' }>;
};

export const ConfirmBody = ({ view }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const wait = useConfirmWait({ planId: view.id, stepIndex: view.stepIndex });
  useConfirmExpiry({
    planId: view.id,
    stepIndex: view.stepIndex,
    askedAt: wait?.askedAt ?? null,
  });
  const confirmKey = `${view.id}:${view.stepIndex}:confirm`;
  const cancelKey = `${view.id}:${view.stepIndex}:cancel`;
  return (
    <div className="flex min-w-0 flex-col gap-default">
      <p className="line-clamp-3 text-prose text-foreground">{view.sentence}</p>
      <ConfirmLine view={view} />
      <div className="flex min-w-0 items-center gap-tight">
        <Button
          variant="primary"
          intent={actionIntentOf({ verb: view.verb })}
          size="sm"
          isBusy={pendingKeys.has(confirmKey)}
          onClick={() => {
            void run({
              key: confirmKey,
              failureTitle: view.verb,
              task: () =>
                useAppStore.getState().confirmStep({ planId: view.id, stepIndex: view.stepIndex }),
            });
          }}
        >
          {view.verb}
        </Button>
        <Button
          variant="quiet"
          size="sm"
          aria-label={NAMES.cancelVoiceSteps}
          isBusy={pendingKeys.has(cancelKey)}
          onClick={() => {
            void run({
              key: cancelKey,
              failureTitle: NAMES.cancelVoiceSteps,
              task: () => useAppStore.getState().cancelPlan({ planId: view.id }),
            });
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
};
