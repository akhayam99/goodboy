import { useEffect, useState } from 'react';
import { Button, cn, FLOATING_SURFACE, IconButton, StatusDot } from '@goodboy/ui';
import { Microphone, MicrophoneSlash, Pause, Play, Square, X } from '@goodboy/ui/icons';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { recordingClockMsOf } from '../../../meeting-recorder/recordingClockMsOf';
import { START_TRANSCRIBING_COPY } from '../../../meetings/copy/startTranscribingCopy';
import type { RecorderOp } from '../callChipTranscribeTypes';
import type { ChipAction } from '../callChipTypes';
import type { ChipPill as ChipPillFace } from '../chipFaceTypes';
import { chipTimeOf } from '../chipTimeOf';
import { useCopyMessage } from '../hooks/useCopyMessage';
import { TRANSCRIBE_CHIP_COPY } from '../transcribeChipCopy';

const CONFIRM_SHOWN_MS = 5_000;
const MESSAGE_SHOWN_MS = 60_000;

type ActParams = {
  readonly action: ChipAction;
};

type OpParams = {
  readonly op: RecorderOp;
};

type Props = {
  readonly face: ChipPillFace;
  readonly now: number;
  readonly canClose: boolean;
  readonly onAct: (params: ActParams) => void;
  readonly onClose: () => void;
};

const STOP = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.stopLabel, variant: 'primary' });
const KEEP = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.keepGoingLabel, variant: 'ghost' });
const COPY = actionButtonLookOf({
  verb: START_TRANSCRIBING_COPY.copyNoticeLabel,
  variant: 'ghost',
});
const PILL = cn(FLOATING_SURFACE, 'flex h-9 w-max items-center gap-tight rounded-full pr-1 pl-3');

export const ChipPill = ({ face, now, canClose, onAct, onClose }: Props) => {
  const { meetingKey, clock, message, mic } = face;
  const [isStopAsked, setIsStopAsked] = useState(false);
  const { state: copyState, copy } = useCopyMessage({ resetKey: meetingKey });
  const recorder = ({ op }: OpParams): void =>
    onAct({ action: { kind: 'recorder', op, meetingKey } });

  useEffect(() => {
    if (!isStopAsked) {
      return;
    }
    const timer = setTimeout(() => setIsStopAsked(false), CONFIRM_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [isStopAsked]);

  const time = clock === null ? null : chipTimeOf({ time: { kind: 'record', clock }, now });
  const status = (
    <>
      <StatusDot
        tone="danger"
        pulsing={face.dot === 'live'}
        isRing={face.dot === 'paused'}
        role="status"
        ariaLabel={face.dot === 'paused' ? 'Paused' : 'Transcribing'}
      />
      <span className="text-ui tabular-nums text-foreground">{face.text ?? time}</span>
    </>
  );

  if (isStopAsked && face.canStop) {
    return (
      <div role="status" data-call-chip="pill" data-tauri-drag-region="deep" className={PILL}>
        {status}
        <Button
          variant={STOP.variant}
          intent={STOP.intent}
          size="sm"
          onClick={() => {
            setIsStopAsked(false);
            recorder({ op: 'stop' });
          }}
        >
          {TRANSCRIBE_CHIP_COPY.stopLabel}
        </Button>
        <Button
          variant={KEEP.variant}
          intent={KEEP.intent}
          size="sm"
          onClick={() => setIsStopAsked(false)}
        >
          {TRANSCRIBE_CHIP_COPY.keepGoingLabel}
        </Button>
      </div>
    );
  }

  const elapsedMs = clock === null ? 0 : recordingClockMsOf({ ...clock, now });
  const isEarly = message !== null && elapsedMs - message.sinceMs < MESSAGE_SHOWN_MS;
  const isMessageShown = isEarly && (copyState === 'idle' || copyState === 'failed');
  return (
    <div role="status" data-call-chip="pill" data-tauri-drag-region="deep" className={PILL}>
      {status}
      {copyState === 'copied' ? (
        <span className="text-meta text-faint-foreground">{TRANSCRIBE_CHIP_COPY.copiedLabel}</span>
      ) : null}
      {isMessageShown && message !== null ? (
        <>
          <span className="text-meta text-faint-foreground">
            {copyState === 'failed'
              ? TRANSCRIBE_CHIP_COPY.copyFailedLine
              : TRANSCRIBE_CHIP_COPY.tellLine}
          </span>
          <Button
            variant={COPY.variant}
            intent={COPY.intent}
            size="sm"
            onClick={() => copy({ text: message.text })}
          >
            {START_TRANSCRIBING_COPY.copyNoticeLabel}
          </Button>
        </>
      ) : null}
      <div className="flex items-center">
        {mic === null ? null : (
          <IconButton
            icon={mic.isMuted ? MicrophoneSlash : Microphone}
            label={mic.isMuted ? TRANSCRIBE_CHIP_COPY.unmuteLabel : TRANSCRIBE_CHIP_COPY.muteLabel}
            size="sm"
            isTooltipSuppressed
            disabled={mic.isDisabled}
            aria-pressed={mic.isMuted}
            className={mic.isMuted ? 'bg-subtle text-faint-foreground' : undefined}
            onClick={() => recorder({ op: mic.isMuted ? 'resume-me' : 'pause-me' })}
          />
        )}
        {face.control === 'pause' ? (
          <IconButton
            icon={Pause}
            label={TRANSCRIBE_CHIP_COPY.pauseLabel}
            size="sm"
            isTooltipSuppressed
            onClick={() => recorder({ op: 'pause' })}
          />
        ) : null}
        {face.control === 'resume' ? (
          <IconButton
            icon={Play}
            label={TRANSCRIBE_CHIP_COPY.resumeLabel}
            size="sm"
            isTooltipSuppressed
            onClick={() => recorder({ op: 'resume' })}
          />
        ) : null}
        {face.canStop ? (
          <IconButton
            icon={Square}
            label={TRANSCRIBE_CHIP_COPY.stopLabel}
            size="sm"
            isTooltipSuppressed
            onClick={() => setIsStopAsked(true)}
          />
        ) : null}
        {canClose ? (
          <IconButton
            icon={X}
            label={TRANSCRIBE_CHIP_COPY.hideLabel}
            size="sm"
            isTooltipSuppressed
            onClick={onClose}
          />
        ) : null}
      </div>
    </div>
  );
};
