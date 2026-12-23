import type { TranscribeAction, TranscribeView } from './callChipTranscribeTypes';
import type { ChipCard, ChipFace, ChipPill, FaceButton } from './chipFaceTypes';
import { endingLineOf } from './endingLineOf';
import { isEndingOf } from './isEndingOf';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';

type Params = {
  readonly view: Extract<TranscribeView, { kind: 'transcribing' }>;
  readonly now: number;
};

const CARD: Pick<ChipCard, 'kind' | 'lineClock' | 'isLineWrapped' | 'pill'> = {
  kind: 'card',
  lineClock: null,
  isLineWrapped: false,
  pill: null,
};

const SAVING: Omit<ChipPill, 'meetingKey'> = {
  kind: 'pill',
  dot: 'still',
  text: TRANSCRIBE_CHIP_COPY.writingLine,
  clock: null,
  control: null,
  mic: null,
  canStop: false,
  message: null,
};

export const transcribingFaceOf = ({ view, now }: Params): ChipFace => {
  const { meetingKey, phase, callEnd, pane } = view;
  const stop: TranscribeAction = { kind: 'recorder', op: 'stop', meetingKey };
  const clock = { elapsedMs: view.elapsedMs, runningSince: view.runningSince };
  const endActions: ReadonlyArray<FaceButton> = [
    {
      label: TRANSCRIBE_CHIP_COPY.keepGoingLabel,
      action: { kind: 'keep-going', meetingKey },
      isPrimary: true,
    },
    { label: TRANSCRIBE_CHIP_COPY.stopLabel, action: stop, isPrimary: false },
  ];
  const pausedPill: ChipPill = {
    kind: 'pill',
    meetingKey,
    dot: 'paused',
    text: null,
    clock,
    control: 'resume',
    mic: { isMuted: view.isMicPaused, isDisabled: true },
    canStop: true,
    message: null,
  };
  if (phase === 'writing') {
    return { ...SAVING, meetingKey };
  }
  if (phase === 'paused' && view.pauseCause === 'left') {
    return {
      ...CARD,
      tone: 'warning',
      title: { kind: 'text', text: TRANSCRIBE_CHIP_COPY.leftTitle },
      line:
        callEnd?.reason === 'left'
          ? { kind: 'countdown', lead: TRANSCRIBE_CHIP_COPY.leftEndsLead, until: callEnd.stopAt }
          : { kind: 'text', text: TRANSCRIBE_CHIP_COPY.leftLine },
      actions: endActions,
      close: { kind: 'dismiss' },
      pill: pausedPill,
    };
  }
  if (callEnd !== null && callEnd.reason !== 'left' && isEndingOf({ callEnd, now })) {
    const resume: FaceButton = {
      label: TRANSCRIBE_CHIP_COPY.resumeLabel,
      action: { kind: 'recorder', op: 'resume', meetingKey },
      isPrimary: true,
    };
    return {
      ...CARD,
      tone: 'warning',
      title: { kind: 'countdown', lead: TRANSCRIBE_CHIP_COPY.endingLead, until: callEnd.stopAt },
      line: { kind: 'text', text: endingLineOf({ reason: callEnd.reason }) },
      actions: phase === 'paused' ? [resume, ...endActions.slice(1)] : endActions,
      close: null,
    };
  }
  if (phase === 'failed') {
    return {
      ...CARD,
      tone: 'danger',
      title: { kind: 'text', text: TRANSCRIBE_CHIP_COPY.failedTitle },
      line: { kind: 'text', text: view.reason ?? TRANSCRIBE_CHIP_COPY.failedLine },
      actions: [
        {
          label: TRANSCRIBE_CHIP_COPY.retryLabel,
          action: { kind: 'recorder', op: 'start', meetingKey },
          isPrimary: true,
        },
      ],
      close: stop,
    };
  }
  if (phase === 'mic-only' || phase === 'call-only') {
    const isCallUnheard = phase === 'mic-only';
    return {
      ...CARD,
      tone: 'warning',
      title: {
        kind: 'text',
        text: isCallUnheard
          ? TRANSCRIBE_CHIP_COPY.callUnheardTitle
          : TRANSCRIBE_CHIP_COPY.micUnheardTitle,
      },
      line: {
        kind: 'text',
        text: isCallUnheard
          ? TRANSCRIBE_CHIP_COPY.callUnheardLine
          : TRANSCRIBE_CHIP_COPY.micUnheardLine,
      },
      actions:
        pane === null
          ? []
          : [
              {
                label: TRANSCRIBE_CHIP_COPY.settingsLabel,
                action: { kind: 'open-settings', pane },
                isPrimary: true,
              },
            ],
      close: { kind: 'dismiss' },
      pill: {
        ...pausedPill,
        dot: 'live',
        control: 'pause',
        mic: { isMuted: view.isMicPaused, isDisabled: false },
      },
    };
  }
  if (phase === 'paused') {
    return pausedPill;
  }
  return {
    kind: 'pill',
    meetingKey,
    dot: 'live',
    text: phase === 'waiting' ? TRANSCRIBE_CHIP_COPY.waitingLine : null,
    clock,
    control: phase === 'waiting' ? null : 'pause',
    mic: phase === 'waiting' ? null : { isMuted: view.isMicPaused, isDisabled: false },
    canStop: true,
    message: phase === 'waiting' ? null : { text: view.noticeText, sinceMs: view.heardAtMs },
  };
};
