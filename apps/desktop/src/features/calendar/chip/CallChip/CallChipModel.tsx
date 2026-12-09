import { Button, Meter } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import type { TranscribeView } from '../callChipTranscribeTypes';
import type { ChipAction } from '../callChipTypes';

type ActParams = {
  readonly action: ChipAction;
};

type Props = {
  readonly view: Extract<TranscribeView, { kind: 'model' }>;
  readonly onAct: (params: ActParams) => void;
};

export const CallChipModel = ({ view, onAct }: Props) => {
  const { action, actionLabel, percent, text } = view;
  const look = actionButtonLookOf({
    verb: actionLabel ?? '',
    variant: action === 'retry' ? 'primary' : 'ghost',
  });
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <p className="text-meta text-muted-foreground">{text}</p>
      {percent === null ? null : <Meter label="Speech model download" value={percent} size="xs" />}
      {action === null || actionLabel === null ? null : (
        <div className="flex min-w-0 items-center justify-end">
          <Button
            variant={look.variant}
            intent={look.intent}
            size="sm"
            onClick={() =>
              onAct({ action: { kind: action === 'retry' ? 'model-retry' : 'model-cancel' } })
            }
          >
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
};
