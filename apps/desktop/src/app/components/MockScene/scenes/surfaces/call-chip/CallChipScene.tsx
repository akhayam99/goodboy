import { POPOVER_WIDTH_CLASS } from '@goodboy/ui';
import { CallChip } from '../../../../../../features/calendar/chip/CallChip';
import type { ChipView } from '../../../../../../features/calendar/chip/callChipTypes';
import { TRANSCRIBE_CHIP_COPY } from '../../../../../../features/calendar/chip/transcribeChipCopy';
import { callNoticeOf } from '../../../../../../features/meetings/copy/callNoticeOf';
import { sceneClock } from '../../../sceneClock';

const CLOCK = sceneClock({ anchor: '2026-11-27T10:29:18.000Z' });
const NOW = CLOCK.ms({ at: '2026-11-27T10:29:18.000Z' });
const START = CLOCK.ms({ at: '2026-11-27T10:30:00.000Z' });
const END = CLOCK.ms({ at: '2026-11-27T11:02:00.000Z' });

const SOON: ChipView = {
  kind: 'soon',
  title: 'Northwind sync: payments-api rollout',
  start: START,
  host: 'meet.google.com',
  rows: [
    {
      key: 'notify-relay',
      text: 'notify-relay · 1 question for you',
      mark: { kind: 'state', state: 'question' },
      canOpen: true,
    },
    {
      key: 'payments-api',
      text: 'payments-api #412 · ready to merge',
      mark: { kind: 'state', state: 'approved' },
      canOpen: true,
    },
  ],
};

const COUNTDOWN: ChipView = {
  kind: 'countdown',
  title: 'Northwind sync',
  start: START,
  end: END,
  host: 'meet.google.com',
  people: ['Mara Acme', 'Dov Cascadia', 'Ana Harborline'],
};

const IN_CALL: ChipView = {
  kind: 'in-call',
  title: 'Northwind sync',
  end: END,
  joinedAt: NOW - 192_000,
  heldCount: 1,
  canTranscribe: true,
  canReturn: true,
};

const NOTICE: ChipView = {
  kind: 'notice',
  title: 'Northwind sync',
  meetingKey: 'northwind-sync',
  noticeText: callNoticeOf({ providerLabel: 'Claude' }),
};

const MODEL: ChipView = {
  kind: 'model',
  title: 'Northwind sync',
  text: 'Downloading the speech model, 38% of 574 MB',
  percent: 38,
  action: 'cancel',
  actionLabel: 'Cancel download',
};

type LiveParams = {
  readonly phase: Extract<ChipView, { kind: 'transcribing' }>['phase'];
  readonly line: string | null;
};

type LiveView = Extract<ChipView, { kind: 'transcribing' }>;

const liveOf = ({ phase, line }: LiveParams): LiveView => ({
  kind: 'transcribing',
  title: 'Northwind sync',
  meetingKey: 'northwind-sync',
  phase,
  elapsedMs: 724_000,
  runningSince: null,
  callEnd: null,
  pauseCause: null,
  isMicPaused: false,
  micLine: null,
  keepGoingUntil: null,
  note: null,
  canReturn: true,
  line,
  pane: phase === 'mic-only' ? 'screenRecording' : phase === 'call-only' ? 'microphone' : null,
});

const SAVED: ChipView = {
  kind: 'saved',
  title: 'Northwind sync',
  meetingKey: 'northwind-sync',
  minutes: 41,
  isLeft: false,
};

const AFTER: ChipView = {
  kind: 'after',
  start: START,
  end: END,
  rows: [
    {
      key: 'notify-relay',
      text: 'notify-relay · migration on staging done',
      mark: { kind: 'dot', tone: 'warning' },
      canOpen: false,
    },
    {
      key: 'ledger-core',
      text: 'ledger-core · 1 question for you',
      mark: { kind: 'state', state: 'question' },
      canOpen: true,
    },
  ],
};

const OFFERED: ChipView = {
  kind: 'offered',
  app: 'Chrome',
  startedAt: START,
  matchedTitle: 'Northwind sync',
};

const ENDED_AT = END + 4_000;

const ENDED: ChipView = {
  ...liveOf({ phase: 'live', line: null }),
  callEnd: {
    reason: 'over',
    hintAt: END,
    warnAt: END + 9 * 60_000,
    stopAt: END + 10 * 60_000,
  },
};

type FrameParams = {
  readonly view: ChipView;
  readonly at?: number;
};

const ignore = (): void => undefined;

const frameOf = ({ view, at = NOW }: FrameParams) => (
  <div className="flex min-h-screen justify-center bg-background p-6">
    <div className={POPOVER_WIDTH_CLASS.wide}>
      <CallChip view={view} now={at} hasFailed={false} onAct={ignore} />
    </div>
  </div>
);

export const CALL_CHIP_SCENES = {
  'call-chip-offered': () => frameOf({ view: OFFERED }),
  'call-chip-ended': () => frameOf({ view: ENDED, at: ENDED_AT }),
  'call-chip-soon': () => frameOf({ view: SOON }),
  'call-chip-countdown': () => frameOf({ view: COUNTDOWN }),
  'call-chip-in-call': () => frameOf({ view: IN_CALL }),
  'call-chip-after': () => frameOf({ view: AFTER }),
  'call-chip-model': () => frameOf({ view: MODEL }),
  'call-chip-notice': () => frameOf({ view: NOTICE }),
  'call-chip-waiting': () =>
    frameOf({ view: liveOf({ phase: 'waiting', line: TRANSCRIBE_CHIP_COPY.waitingLine }) }),
  'call-chip-transcribing': () => frameOf({ view: liveOf({ phase: 'live', line: null }) }),
  'call-chip-paused': () =>
    frameOf({ view: liveOf({ phase: 'paused', line: TRANSCRIBE_CHIP_COPY.pausedLine }) }),
  'call-chip-mic-only': () =>
    frameOf({ view: liveOf({ phase: 'mic-only', line: TRANSCRIBE_CHIP_COPY.micOnlyLine }) }),
  'call-chip-call-only': () =>
    frameOf({ view: liveOf({ phase: 'call-only', line: TRANSCRIBE_CHIP_COPY.callOnlyLine }) }),
  'call-chip-writing': () =>
    frameOf({ view: liveOf({ phase: 'writing', line: TRANSCRIBE_CHIP_COPY.writingLine }) }),
  'call-chip-saved': () => frameOf({ view: SAVED }),
};
