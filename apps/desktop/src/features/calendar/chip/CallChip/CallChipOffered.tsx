import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import type { ChipAction } from '../callChipTypes';
import { OFFER_CHIP_COPY } from '../offerChipCopy';
import { TRANSCRIBE_CHIP_COPY } from '../transcribeChipCopy';

type ActParams = {
  readonly action: ChipAction;
};

type Props = {
  readonly onAct: (params: ActParams) => void;
};

const TRANSCRIBE = actionButtonLookOf({
  verb: TRANSCRIBE_CHIP_COPY.transcribeLabel,
  variant: 'primary',
});
const NOT_NOW = actionButtonLookOf({ verb: OFFER_CHIP_COPY.notNowLabel, variant: 'ghost' });

export const CallChipOffered = ({ onAct }: Props) => (
  <div className="flex min-w-0 items-center justify-end gap-tight">
    <Button
      variant={NOT_NOW.variant}
      intent={NOT_NOW.intent}
      size="sm"
      onClick={() => onAct({ action: { kind: 'not-now' } })}
    >
      {OFFER_CHIP_COPY.notNowLabel}
    </Button>
    <Button
      variant={TRANSCRIBE.variant}
      intent={TRANSCRIBE.intent}
      size="sm"
      onClick={() => onAct({ action: { kind: 'transcribe' } })}
    >
      {TRANSCRIBE_CHIP_COPY.transcribeLabel}
    </Button>
  </div>
);
