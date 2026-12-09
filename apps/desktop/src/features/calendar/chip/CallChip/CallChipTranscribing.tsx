import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import type { RecorderOp, TranscribeView } from '../callChipTranscribeTypes';
import type { ChipAction } from '../callChipTypes';
import { autoStopLineOf } from '../autoStopLineOf';
import { endHintLineOf } from '../endHintLineOf';
import { LEAVE_CHIP_COPY } from '../leaveChipCopy';
import { leaveLineOf } from '../leaveLineOf';
import { MIC_CHIP_COPY } from '../micChipCopy';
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

const RETURN = actionButtonLookOf({ verb: 'Return to call', variant: 'secondary' });
const RESUME = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.resumeLabel, variant: 'primary' });
const RETRY = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.retryLabel, variant: 'primary' });
const SETTINGS = actionButtonLookOf({
  verb: TRANSCRIBE_CHIP_COPY.settingsLabel,
  variant: 'primary',
});
const KEEP_GOING = actionButtonLookOf({
  verb: LEAVE_CHIP_COPY.keepGoingLabel,
  variant: 'primary',
});
const KEEP_GOING_BESIDE = actionButtonLookOf({
  verb: LEAVE_CHIP_COPY.keepGoingLabel,
  variant: 'secondary',
});
const PAUSE = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.pauseLabel, variant: 'primary' });
const PAUSE_ME = actionButtonLookOf({ verb: MIC_CHIP_COPY.pauseLabel, variant: 'ghost' });
const RESUME_ME = actionButtonLookOf({ verb: MIC_CHIP_COPY.resumeLabel, variant: 'secondary' });
const STOP = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.stopLabel, variant: 'ghost' });
const CLOSE = actionButtonLookOf({ verb: TRANSCRIBE_CHIP_COPY.closeLabel, variant: 'ghost' });

export const CallChipTranscribing = ({ view, now, onAct }: Props) => {
  const { meetingKey, phase, pane, line } = view;
  const recorder = ({ op }: OpParams): void =>
    onAct({ action: { kind: 'recorder', op, meetingKey } });
  const isRunning = phase === 'live' || phase === 'waiting';
  const callEnd = phase === 'writing' ? null : view.callEnd;
  const stopLine = autoStopLineOf({ callEnd, now });
  const hintLine = endHintLineOf({ callEnd, now });
  const leaveLine = leaveLineOf({
    pauseCause: view.pauseCause,
    callEnd: view.callEnd,
    keepGoingUntil: view.keepGoingUntil,
    note: view.note,
    now,
  });
  const isLeft = phase === 'paused' && view.pauseCause === 'left';
  const isRecording = isRunning || phase === 'mic-only' || phase === 'call-only';
  const canKeepGoing = isLeft || (isRecording && (stopLine !== null || hintLine !== null));
  const canResumeMe = view.isMicPaused && (isRecording || phase === 'paused');
  const keepGoing = isLeft ? KEEP_GOING : KEEP_GOING_BESIDE;

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {line === null ? null : <p className="text-meta text-muted-foreground">{line}</p>}
      {leaveLine === null ? null : (
        <p className={isLeft ? 'text-meta text-warning' : 'text-meta text-muted-foreground'}>
          {leaveLine}
        </p>
      )}
      {view.micLine === null ? null : (
        <p className="text-meta text-muted-foreground">{view.micLine}</p>
      )}
      {hintLine === null ? null : <p className="text-meta text-foreground">{hintLine}</p>}
      {stopLine === null ? null : <p className="text-meta text-warning">{stopLine}</p>}
      {phase === 'writing' ? null : (
        <div className="flex min-w-0 flex-wrap items-center gap-tight">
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
          {phase === 'paused' && !isLeft ? (
            <Button
              variant={RESUME.variant}
              intent={RESUME.intent}
              size="sm"
              onClick={() => recorder({ op: 'resume' })}
            >
              {TRANSCRIBE_CHIP_COPY.resumeLabel}
            </Button>
          ) : null}
          {canKeepGoing ? (
            <Button
              variant={keepGoing.variant}
              intent={keepGoing.intent}
              size="sm"
              onClick={() => onAct({ action: { kind: 'keep-going', meetingKey } })}
            >
              {LEAVE_CHIP_COPY.keepGoingLabel}
            </Button>
          ) : null}
          {isRunning && !view.isMicPaused ? (
            <Button
              variant={PAUSE_ME.variant}
              intent={PAUSE_ME.intent}
              size="sm"
              onClick={() => recorder({ op: 'pause-me' })}
            >
              {MIC_CHIP_COPY.pauseLabel}
            </Button>
          ) : null}
          {canResumeMe ? (
            <Button
              variant={RESUME_ME.variant}
              intent={RESUME_ME.intent}
              size="sm"
              onClick={() => recorder({ op: 'resume-me' })}
            >
              {MIC_CHIP_COPY.resumeLabel}
            </Button>
          ) : null}
          {isRunning && view.canReturn ? (
            <Button
              variant={RETURN.variant}
              intent={RETURN.intent}
              size="sm"
              onClick={() => onAct({ action: { kind: 'return' } })}
            >
              Return to call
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
          <span className="flex-1" />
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
            <Button
              variant={STOP.variant}
              intent={STOP.intent}
              size="sm"
              onClick={() => recorder({ op: 'stop' })}
            >
              {TRANSCRIBE_CHIP_COPY.stopLabel}
            </Button>
          )}
        </div>
      )}
      <p className="text-meta text-faint-foreground">{TRANSCRIBE_CHIP_COPY.hiddenLine}</p>
    </div>
  );
};
