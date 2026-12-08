import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import type { TranscribeView } from '../callChipTranscribeTypes';
import type { ChipAction } from '../callChipTypes';
import { LEAVE_CHIP_COPY } from '../leaveChipCopy';
import { TRANSCRIBE_CHIP_COPY } from '../transcribeChipCopy';

type ActParams = {
  readonly action: ChipAction;
};

type Props = {
  readonly view: Extract<TranscribeView, { kind: 'saved' }>;
  readonly onAct: (params: ActParams) => void;
};

const OPEN = actionButtonLookOf({
  verb: TRANSCRIBE_CHIP_COPY.openMeetingLabel,
  variant: 'primary',
});
const CLOSE = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.closeLabel, variant: 'ghost' });

export const CallChipSaved = ({ view, onAct }: Props) => (
  <div className="flex min-w-0 flex-col gap-tight">
    <p className="text-meta text-muted-foreground">
      {view.isLeft ? LEAVE_CHIP_COPY.endedLine : TRANSCRIBE_CHIP_COPY.savedLine}
    </p>
    <div className="flex min-w-0 items-center justify-end gap-tight">
      <Button
        variant={CLOSE.variant}
        intent={CLOSE.intent}
        size="sm"
        onClick={() => onAct({ action: { kind: 'close-saved' } })}
      >
        {TRANSCRIBE_CHIP_COPY.closeLabel}
      </Button>
      <Button
        variant={OPEN.variant}
        intent={OPEN.intent}
        size="sm"
        onClick={() => onAct({ action: { kind: 'open-meeting', meetingKey: view.meetingKey } })}
      >
        {TRANSCRIBE_CHIP_COPY.openMeetingLabel}
      </Button>
    </div>
  </div>
);
