import type { ReactElement } from 'react';
import type { ChipView } from '../../../../../../features/calendar/chip/callChipTypes';
import { TRANSCRIBE_CHIP_COPY } from '../../../../../../features/calendar/chip/transcribeChipCopy';
import { callNoticeOf } from '../../../../../../features/meetings/copy/callNoticeOf';
import { sceneClock } from '../../../sceneClock';
import { CallChipFrame } from './CallChipFrame';

const MINUTE = 60_000;
const CLOCK = sceneClock({ anchor: '2026-11-27T10:29:18.000Z' });
const NOW = CLOCK.ms({ at: '2026-11-27T10:29:18.000Z' });
const START = CLOCK.ms({ at: '2026-11-27T10:30:00.000Z' });
const KEY = 'northwind-sync';
const TITLE = 'Northwind sync';
const MESSAGE = callNoticeOf({ providerLabel: 'Claude' });

type LiveView = Extract<ChipView, { kind: 'transcribing' }>;

type Row = Readonly<{
  id: string;
  view: ChipView;
  now: number;
  pressed: string | null;
}>;

type RowParams = {
  readonly id: string;
  readonly view: ChipView;
  readonly now?: number;
  readonly pressed?: string | null;
};

const LIVE: LiveView = {
  kind: 'transcribing',
  meetingKey: KEY,
  phase: 'live',
  elapsedMs: 724_000,
  runningSince: null,
  callEnd: null,
  pauseCause: null,
  isMicPaused: false,
  reason: null,
  pane: null,
  noticeText: MESSAGE,
  heardAtMs: 0,
};

const rowOf = ({ id, view, now = NOW, pressed = null }: RowParams): Row => ({
  id,
  view,
  now,
  pressed,
});

const ROWS: ReadonlyArray<Row> = [
  rowOf({
    id: 'soon',
    view: { kind: 'soon', title: TITLE, start: START, canJoin: true, recording: null },
    now: START - 5 * MINUTE,
  }),
  rowOf({
    id: 'countdown',
    view: {
      kind: 'countdown',
      title: TITLE,
      start: START,
      canJoin: true,
      canTranscribe: true,
      recording: null,
    },
  }),
  rowOf({
    id: 'check-link',
    view: { kind: 'check-link', title: TITLE, host: 'calls.harborline.example' },
  }),
  rowOf({
    id: 'offered',
    view: {
      kind: 'offered',
      title: TITLE,
      app: 'Chrome',
      start: START,
      isOnCalendar: true,
      canJoin: false,
    },
    now: START + MINUTE,
  }),
  rowOf({ id: 'notice', view: { kind: 'notice', meetingKey: KEY, noticeText: MESSAGE } }),
  rowOf({ id: 'model', view: { kind: 'model', percent: 42 } }),
  rowOf({
    id: 'failed',
    view: {
      kind: 'fault',
      title: TRANSCRIBE_CHIP_COPY.failedTitle,
      reason: 'The microphone went away.',
      retry: 'transcribe',
    },
  }),
  rowOf({
    id: 'waiting',
    view: { ...LIVE, phase: 'waiting', elapsedMs: 0 },
    now: START + 2 * MINUTE,
  }),
  rowOf({ id: 'message', view: { ...LIVE, elapsedMs: 18_000 } }),
  rowOf({ id: 'transcribing', view: LIVE }),
  rowOf({ id: 'stop', view: LIVE, pressed: TRANSCRIBE_CHIP_COPY.stopLabel }),
  rowOf({ id: 'muted', view: { ...LIVE, isMicPaused: true } }),
  rowOf({ id: 'paused', view: { ...LIVE, phase: 'paused', pauseCause: 'me' } }),
  rowOf({
    id: 'left',
    view: {
      ...LIVE,
      phase: 'paused',
      pauseCause: 'left',
      callEnd: { reason: 'left', warnAt: NOW, stopAt: NOW + 4 * MINUTE + 12_000 },
    },
  }),
  rowOf({ id: 'unheard', view: { ...LIVE, phase: 'call-only', pane: 'microphone' } }),
  rowOf({
    id: 'ending',
    view: {
      ...LIVE,
      callEnd: { reason: 'over', warnAt: NOW - 30_000, stopAt: NOW + 30_000 },
    },
  }),
  rowOf({
    id: 'saved',
    view: { kind: 'saved', title: TITLE, meetingKey: KEY, minutes: 42 },
  }),
  rowOf({
    id: 'next-meeting',
    view: {
      kind: 'soon',
      title: 'Acme review',
      start: NOW + 5 * MINUTE,
      canJoin: true,
      recording: { elapsedMs: 41 * MINUTE, runningSince: null },
    },
  }),
];

type SceneParams = {
  readonly row: Row;
  readonly theme: 'light' | 'dark';
};

const sceneOf =
  ({ row, theme }: SceneParams) =>
  (): ReactElement => (
    <CallChipFrame view={row.view} now={row.now} theme={theme} pressed={row.pressed} />
  );

export const CALL_CHIP_SCENES: Readonly<Record<string, () => ReactElement>> = Object.fromEntries(
  ROWS.flatMap((row) => [
    [`call-chip-${row.id}`, sceneOf({ row, theme: 'dark' })],
    [`call-chip-${row.id}-light`, sceneOf({ row, theme: 'light' })],
  ]),
);
