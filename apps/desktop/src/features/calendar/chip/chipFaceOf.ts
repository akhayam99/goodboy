import { START_TRANSCRIBING_COPY } from '../../meetings/copy/startTranscribingCopy';
import type { FaultRetry } from './callChipTranscribeTypes';
import type { ChipAction, ChipView } from './callChipTypes';
import type { ChipCard, ChipFace, ChipText, FaceButton } from './chipFaceTypes';
import { chipTimeOf } from './chipTimeOf';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';
import { transcribingFaceOf } from './transcribingFaceOf';

type Params = {
  readonly view: ChipView;
  readonly now: number;
};

type TextParams = {
  readonly text: string;
};

type ReminderParams = {
  readonly view: Extract<ChipView, { kind: 'soon' | 'countdown' }>;
};

type OfferedParams = {
  readonly view: Extract<ChipView, { kind: 'offered' }>;
};

const HIDE: ChipAction = { kind: 'hide' };
const JOIN: ChipAction = { kind: 'join' };
const TRANSCRIBE: ChipAction = { kind: 'transcribe' };
const CLOSE_CARD: ChipAction = { kind: 'close-card' };

const CARD: Pick<ChipCard, 'kind' | 'lineClock' | 'isLineWrapped' | 'pill'> = {
  kind: 'card',
  lineClock: null,
  isLineWrapped: false,
  pill: null,
};

const RETRY_OF: Readonly<Record<FaultRetry, ChipAction>> = {
  transcribe: TRANSCRIBE,
  'model-retry': { kind: 'model-retry' },
  join: JOIN,
};

const faceTextOf = ({ text }: TextParams): ChipText => ({ kind: 'text', text });

const reminderFaceOf = ({ view }: ReminderParams): ChipFace => {
  const join: ReadonlyArray<FaceButton> = view.canJoin
    ? [{ label: TRANSCRIBE_CHIP_COPY.joinLabel, action: JOIN, isPrimary: true }]
    : [];
  const canTranscribe = view.kind === 'countdown' && view.canTranscribe;
  const transcribe: ReadonlyArray<FaceButton> = canTranscribe
    ? [
        {
          label: TRANSCRIBE_CHIP_COPY.transcribeLabel,
          action: TRANSCRIBE,
          isPrimary: !view.canJoin,
        },
      ]
    : [];
  return {
    ...CARD,
    tone: 'info',
    title: faceTextOf({ text: view.title }),
    line: { kind: 'start', start: view.start },
    lineClock: view.recording,
    actions: [...join, ...transcribe],
    close: HIDE,
  };
};

const offeredFaceOf = ({ view }: OfferedParams): ChipFace => {
  const callIn = view.app === null ? null : `${TRANSCRIBE_CHIP_COPY.callInStart} ${view.app}`;
  const eventLine: ChipText =
    callIn === null ? { kind: 'start', start: view.start } : faceTextOf({ text: callIn });
  return {
    ...CARD,
    tone: 'success',
    title: faceTextOf({ text: view.isOnCalendar || callIn === null ? view.title : callIn }),
    line: view.isOnCalendar ? eventLine : { kind: 'since', at: view.start },
    actions: [
      { label: TRANSCRIBE_CHIP_COPY.transcribeLabel, action: TRANSCRIBE, isPrimary: true },
      ...(view.canJoin
        ? [{ label: TRANSCRIBE_CHIP_COPY.joinLabel, action: JOIN, isPrimary: false }]
        : []),
    ],
    close: HIDE,
  };
};

export const chipFaceOf = ({ view, now }: Params): ChipFace => {
  if (view.kind === 'transcribing') {
    return transcribingFaceOf({ view, now });
  }
  if (view.kind === 'soon' || view.kind === 'countdown') {
    return reminderFaceOf({ view });
  }
  if (view.kind === 'offered') {
    return offeredFaceOf({ view });
  }
  if (view.kind === 'check-link') {
    return {
      ...CARD,
      tone: 'info',
      title: faceTextOf({ text: view.title }),
      line: faceTextOf({ text: view.host }),
      actions: [{ label: TRANSCRIBE_CHIP_COPY.openLinkLabel, action: JOIN, isPrimary: true }],
      close: HIDE,
    };
  }
  if (view.kind === 'fault') {
    return {
      ...CARD,
      tone: 'danger',
      title: faceTextOf({ text: view.title }),
      line: faceTextOf({ text: view.reason }),
      actions:
        view.retry === null
          ? []
          : [
              {
                label: TRANSCRIBE_CHIP_COPY.retryLabel,
                action: RETRY_OF[view.retry],
                isPrimary: true,
              },
            ],
      close: view.retry === 'model-retry' ? { kind: 'model-cancel' } : CLOSE_CARD,
    };
  }
  if (view.kind === 'model') {
    const percent =
      view.percent === null
        ? TRANSCRIBE_CHIP_COPY.modelChecking
        : chipTimeOf({ time: { kind: 'percent', percent: view.percent }, now });
    return {
      ...CARD,
      tone: 'info',
      title: faceTextOf({ text: TRANSCRIBE_CHIP_COPY.modelTitle }),
      line: faceTextOf({ text: percent }),
      actions: [
        {
          label: TRANSCRIBE_CHIP_COPY.cancelLabel,
          action: { kind: 'model-cancel' },
          isPrimary: false,
        },
      ],
      close: null,
    };
  }
  if (view.kind === 'notice') {
    const { meetingKey, noticeText } = view;
    return {
      ...CARD,
      tone: 'info',
      title: faceTextOf({ text: START_TRANSCRIBING_COPY.title }),
      line: faceTextOf({ text: noticeText }),
      isLineWrapped: true,
      actions: [
        {
          label: START_TRANSCRIBING_COPY.copyNoticeLabel,
          action: { kind: 'copy', text: noticeText },
          isPrimary: false,
        },
        {
          label: START_TRANSCRIBING_COPY.startLabel,
          action: { kind: 'recorder', op: 'start', meetingKey },
          isPrimary: true,
        },
      ],
      close: { kind: 'recorder', op: 'stop', meetingKey },
    };
  }
  const minutes = chipTimeOf({ time: { kind: 'minutes', minutes: view.minutes }, now });
  return {
    ...CARD,
    tone: 'success',
    title: faceTextOf({ text: TRANSCRIBE_CHIP_COPY.savedTitle }),
    line: faceTextOf({ text: `${view.title}, ${minutes}` }),
    actions: [
      {
        label: TRANSCRIBE_CHIP_COPY.openMeetingLabel,
        action: { kind: 'open-meeting', meetingKey: view.meetingKey },
        isPrimary: true,
      },
    ],
    close: CLOSE_CARD,
  };
};
