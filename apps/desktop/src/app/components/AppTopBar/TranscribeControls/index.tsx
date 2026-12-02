import { useState } from 'react';
import { Button, TOP_BAR_CONTROL, cn } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../../features/actions/actionButtonLookOf';
import { callChipCommands } from '../../../../features/calendar/chip/callChipCommands';
import type { TranscribeAction } from '../../../../features/calendar/chip/callChipTranscribeTypes';
import { LEAVE_CHIP_COPY } from '../../../../features/calendar/chip/leaveChipCopy';
import { MIC_CHIP_COPY } from '../../../../features/calendar/chip/micChipCopy';
import { reportChipError } from '../../../../features/calendar/chip/reportChipError';
import { TRANSCRIBE_CHIP_COPY } from '../../../../features/calendar/chip/transcribeChipCopy';
import { useNowRecording } from '../NowChip/useNowRecording';

type ActParams = {
  readonly action: TranscribeAction;
};

const PAUSE = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.pauseLabel, variant: 'ghost' });
const RESUME = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.resumeLabel, variant: 'secondary' });
const PAUSE_ME = actionButtonLookOf({ verb: MIC_CHIP_COPY.pauseLabel, variant: 'ghost' });
const RESUME_ME = actionButtonLookOf({ verb: MIC_CHIP_COPY.resumeLabel, variant: 'secondary' });
const KEEP_GOING = actionButtonLookOf({
  verb: LEAVE_CHIP_COPY.keepGoingLabel,
  variant: 'secondary',
});
const STOP = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.stopLabel, variant: 'ghost' });
const BUTTON = cn(TOP_BAR_CONTROL.height, TOP_BAR_CONTROL.radius, 'shrink-0 px-2 font-normal');

export const TranscribeControls = () => {
  const recording = useNowRecording();
  const [isBusy, setIsBusy] = useState(false);
  const { meetingKey } = recording;
  if (meetingKey === null || !recording.isRecording || recording.isStopping) {
    return null;
  }
  const isLeft = !recording.isRunning && recording.pauseCause === 'left';
  const isPaused = !recording.isRunning && !isLeft;

  const act = ({ action }: ActParams): void => {
    setIsBusy(true);
    callChipCommands
      .act({ action })
      .catch((error: unknown) =>
        reportChipError({ title: "Couldn't change the transcript", error }),
      )
      .finally(() => setIsBusy(false));
  };

  return (
    <div
      role="group"
      aria-label="Transcript"
      data-transcribe-controls=""
      className="flex items-center gap-1"
    >
      {isLeft ? (
        <span className="hidden text-meta text-muted-foreground @min-[1440px]/topbar:inline">
          {LEAVE_CHIP_COPY.leftLine}
        </span>
      ) : null}
      {recording.isRunning ? (
        <Button
          variant={PAUSE.variant}
          intent={PAUSE.intent}
          size="sm"
          className={BUTTON}
          disabled={isBusy}
          onClick={() => act({ action: { kind: 'recorder', op: 'pause', meetingKey } })}
        >
          {TRANSCRIBE_CHIP_COPY.pauseLabel}
        </Button>
      ) : null}
      {isPaused ? (
        <Button
          variant={RESUME.variant}
          intent={RESUME.intent}
          size="sm"
          className={BUTTON}
          disabled={isBusy}
          onClick={() => act({ action: { kind: 'recorder', op: 'resume', meetingKey } })}
        >
          {TRANSCRIBE_CHIP_COPY.resumeLabel}
        </Button>
      ) : null}
      {isLeft ? (
        <Button
          variant={KEEP_GOING.variant}
          intent={KEEP_GOING.intent}
          size="sm"
          className={BUTTON}
          disabled={isBusy}
          onClick={() => act({ action: { kind: 'keep-going', meetingKey } })}
        >
          {LEAVE_CHIP_COPY.keepGoingLabel}
        </Button>
      ) : null}
      {recording.isRunning && !recording.isMicPaused ? (
        <Button
          variant={PAUSE_ME.variant}
          intent={PAUSE_ME.intent}
          size="sm"
          className={BUTTON}
          disabled={isBusy}
          onClick={() => act({ action: { kind: 'recorder', op: 'pause-me', meetingKey } })}
        >
          {MIC_CHIP_COPY.pauseLabel}
        </Button>
      ) : null}
      {recording.isMicPaused ? (
        <Button
          variant={RESUME_ME.variant}
          intent={RESUME_ME.intent}
          size="sm"
          className={BUTTON}
          disabled={isBusy}
          onClick={() => act({ action: { kind: 'recorder', op: 'resume-me', meetingKey } })}
        >
          {MIC_CHIP_COPY.resumeLabel}
        </Button>
      ) : null}
      <Button
        variant={STOP.variant}
        intent={STOP.intent}
        size="sm"
        className={BUTTON}
        disabled={isBusy}
        onClick={() => act({ action: { kind: 'recorder', op: 'stop', meetingKey } })}
      >
        {TRANSCRIBE_CHIP_COPY.stopLabel}
      </Button>
    </div>
  );
};
