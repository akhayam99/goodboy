import { useState } from 'react';
import { Button, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { recordingClockMsOf } from '../../../meeting-recorder/recordingClockMsOf';
import { stopAndDeleteConfirmOf } from '../../../meetings/copy/stopAndDeleteConfirmOf';
import type { RecorderOp, TranscribeView } from '../callChipTranscribeTypes';
import type { ChipAction } from '../callChipTypes';
import { autoStopLineOf } from '../autoStopLineOf';
import { TRANSCRIBE_CHIP_COPY } from '../transcribeChipCopy';

type ActParams = {
  readonly action: ChipAction;
};

type Props = {
  readonly view: Extract<TranscribeView, { kind: 'transcribing' }>;
  readonly now: number;
  readonly onAct: (params: ActParams) => void;
};

type OpParams = {
  readonly op: RecorderOp;
};

const MINUTE_MS = 60_000;
const RETURN = actionButtonLookOf({ verb: 'Return to call', variant: 'primary' });
const RESUME = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.resumeLabel, variant: 'primary' });
const RETRY = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.retryLabel, variant: 'primary' });
const SETTINGS = actionButtonLookOf({
  verb: TRANSCRIBE_CHIP_COPY.settingsLabel,
  variant: 'primary',
});
const PAUSE = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.pauseLabel, variant: 'ghost' });
const STOP = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.stopLabel, variant: 'ghost' });
const CLOSE = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.closeLabel, variant: 'ghost' });
const DELETE = actionButtonLookOf({
  verb: TRANSCRIBE_CHIP_COPY.stopAndDeleteLabel,
  variant: 'ghost',
});

export const CallChipTranscribing = ({ view, now, onAct }: Props) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const { meetingKey, phase, pane, line } = view;
  const minutes = Math.floor(
    recordingClockMsOf({ elapsedMs: view.elapsedMs, runningSince: view.runningSince, now }) /
      MINUTE_MS,
  );
  const confirm = stopAndDeleteConfirmOf({ minutes });
  const recorder = ({ op }: OpParams): void =>
    onAct({ action: { kind: 'recorder', op, meetingKey } });
  const isRunning = phase === 'live' || phase === 'waiting';
  const stopLine = autoStopLineOf({ autoStopAt: view.autoStopAt, now });

  if (isConfirming) {
    return (
      <InlineConfirm
        role="danger"
        icon={<Trash2 size={ICON_SIZE.notice} aria-hidden />}
        title={confirm.title}
        description={confirm.line}
        confirmLabel={confirm.confirmLabel}
        cancelLabel={confirm.cancelLabel}
        onConfirm={() => onAct({ action: { kind: 'stop-and-delete', meetingKey } })}
        onCancel={() => setIsConfirming(false)}
      />
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {line === null ? null : <p className="text-meta text-muted-foreground">{line}</p>}
      {stopLine === null ? null : <p className="text-meta text-warning">{stopLine}</p>}
      {phase === 'writing' ? null : (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {isRunning ? (
            <Button
              variant={PAUSE.variant}
              intent={PAUSE.intent}
              size="sm"
              onClick={() => recorder({ op: 'pause' })}
            >
              {TRANSCRIBE_CHIP_COPY.pauseLabel}
            </Button>
          ) : null}
          {phase === 'failed' ? (
            <Button
              variant={CLOSE.variant}
              intent={CLOSE.intent}
              size="sm"
              onClick={() => recorder({ op: 'stop' })}
            >
              {TRANSCRIBE_CHIP_COPY.closeLabel}
            </Button>
          ) : (
            <>
              <Button
                variant={STOP.variant}
                intent={STOP.intent}
                size="sm"
                onClick={() => recorder({ op: 'stop' })}
              >
                {TRANSCRIBE_CHIP_COPY.stopLabel}
              </Button>
              <Button
                variant={DELETE.variant}
                intent={DELETE.intent}
                size="sm"
                onClick={() => setIsConfirming(true)}
              >
                {TRANSCRIBE_CHIP_COPY.stopAndDeleteLabel}
              </Button>
            </>
          )}
          <span className="flex-1" />
          {isRunning ? (
            <Button
              variant={RETURN.variant}
              intent={RETURN.intent}
              size="sm"
              onClick={() => onAct({ action: { kind: 'return' } })}
            >
              Return to call
            </Button>
          ) : null}
          {phase === 'paused' ? (
            <Button
              variant={RESUME.variant}
              intent={RESUME.intent}
              size="sm"
              onClick={() => recorder({ op: 'resume' })}
            >
              {TRANSCRIBE_CHIP_COPY.resumeLabel}
            </Button>
          ) : null}
          {phase === 'failed' ? (
            <Button
              variant={RETRY.variant}
              intent={RETRY.intent}
              size="sm"
              onClick={() => recorder({ op: 'start' })}
            >
              {TRANSCRIBE_CHIP_COPY.retryLabel}
            </Button>
          ) : null}
          {(phase === 'mic-only' || phase === 'call-only') && pane !== null ? (
            <Button
              variant={SETTINGS.variant}
              intent={SETTINGS.intent}
              size="sm"
              onClick={() => onAct({ action: { kind: 'open-settings', pane } })}
            >
              {TRANSCRIBE_CHIP_COPY.settingsLabel}
            </Button>
          ) : null}
        </div>
      )}
      <p className="text-meta text-faint-foreground">{TRANSCRIBE_CHIP_COPY.hiddenLine}</p>
    </div>
  );
};
