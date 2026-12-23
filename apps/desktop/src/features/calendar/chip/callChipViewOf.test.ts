import { describe, expect, it } from 'vitest';
import { adhocCallOf } from './adhocCallOf';
import type { TranscribeView } from './callChipTranscribeTypes';
import type { ChipCall, ChipState } from './callChipTypes';
import { callChipViewOf } from './callChipViewOf';

const MINUTE = 60_000;
const START = new Date(2026, 11, 1, 14, 5).getTime();

const HUDDLE: ChipCall = adhocCallOf({
  family: {
    family: 'slack',
    label: 'Slack',
    kind: 'app',
    phase: 'present',
    episode: 1,
    startedAtMs: START,
    goneAtMs: null,
    isMeasured: false,
    canEndByPresence: false,
    canFollowMute: false,
  },
});

const SYNC: ChipCall = {
  id: 'harborline-sync',
  title: 'Harborline weekly sync',
  start: START,
  end: START + 30 * MINUTE,
  key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: START },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

type Transcribing = Extract<TranscribeView, { kind: 'transcribing' }>;

const transcribing = (overrides: Partial<Transcribing>): Transcribing => ({
  kind: 'transcribing',
  meetingKey: 'acme-review',
  phase: 'live',
  elapsedMs: 41 * MINUTE,
  runningSince: START,
  callEnd: null,
  pauseCause: null,
  isMicPaused: false,
  reason: null,
  pane: null,
  noticeText: 'Heads up',
  heardAtMs: 0,
  ...overrides,
});

type ViewParams = {
  readonly state: ChipState;
  readonly transcribe?: TranscribeView | null;
  readonly canTranscribe?: boolean;
};

const viewOf = ({ state, transcribe = null, canTranscribe = true }: ViewParams) =>
  callChipViewOf({ state, canTranscribe, transcribe, now: START });

describe('callChipViewOf', () => {
  it('shows nothing while nothing is on', () => {
    expect(viewOf({ state: { kind: 'hidden' } })).toBeNull();
  });

  it('offers a call with no event by its own name, not on the calendar', () => {
    expect(
      viewOf({
        state: {
          kind: 'offered',
          call: HUDDLE,
          app: 'Slack',
          offeredAt: START,
          isJoined: false,
          reminder: null,
        },
      }),
    ).toEqual({
      kind: 'offered',
      title: HUDDLE.title,
      app: 'Slack',
      start: START,
      isOnCalendar: false,
      canJoin: false,
    });
  });

  it('names the event an offer matched', () => {
    const view = viewOf({
      state: {
        kind: 'offered',
        call: SYNC,
        app: 'Chrome',
        offeredAt: START,
        isJoined: false,
        reminder: null,
      },
    });

    expect(view).toMatchObject({
      kind: 'offered',
      title: 'Harborline weekly sync',
      isOnCalendar: true,
      canJoin: true,
    });
  });

  it('keeps an event with no call link on the calendar, with nothing to join', () => {
    const view = viewOf({
      state: {
        kind: 'offered',
        call: { ...SYNC, link: null },
        app: 'Chrome',
        offeredAt: START,
        isJoined: false,
        reminder: null,
      },
    });

    expect(view).toMatchObject({ kind: 'offered', isOnCalendar: true, canJoin: false });
  });

  it('offers Transcribe call on the countdown only when a transcript can start', () => {
    const state: ChipState = { kind: 'countdown', call: SYNC };

    expect(viewOf({ state })).toMatchObject({ canJoin: true, canTranscribe: true });
    expect(viewOf({ state, canTranscribe: false })).toMatchObject({ canTranscribe: false });
  });

  it('shows the host of an unknown link', () => {
    const call: ChipCall = { ...SYNC, link: 'https://calls.harborline.example/r/1' };

    expect(viewOf({ state: { kind: 'check-link', call } })).toEqual({
      kind: 'check-link',
      title: SYNC.title,
      host: 'calls.harborline.example',
    });
  });
});

describe('callChipViewOf, while a transcript runs', () => {
  it('shows the transcript when the chip has nothing else', () => {
    const transcribe = transcribing({});

    expect(viewOf({ state: { kind: 'hidden' }, transcribe })).toBe(transcribe);
  });

  it('puts the reminder of the next meeting over the quiet pill, carrying its clock', () => {
    for (const kind of ['soon', 'countdown'] as const) {
      const view = viewOf({ state: { kind, call: SYNC }, transcribe: transcribing({}) });

      expect(view).toMatchObject({
        kind,
        title: SYNC.title,
        recording: { elapsedMs: 41 * MINUTE, runningSince: START },
      });
    }
  });

  it('never offers a second transcript on that reminder', () => {
    const view = viewOf({
      state: { kind: 'countdown', call: SYNC },
      transcribe: transcribing({}),
    });

    expect(view).toMatchObject({ canTranscribe: false });
  });

  it('keeps a decision of the transcript over the reminder', () => {
    const failed = transcribing({ phase: 'failed' });
    const left = transcribing({ phase: 'paused', pauseCause: 'left' });
    const ending = transcribing({
      callEnd: { reason: 'over', warnAt: START - 1, stopAt: START + MINUTE },
    });
    const saving = transcribing({ phase: 'writing' });

    for (const transcribe of [failed, left, ending, saving]) {
      expect(viewOf({ state: { kind: 'soon', call: SYNC }, transcribe })).toBe(transcribe);
    }
  });

  it('keeps the transcript, the message and the saved card over an offer', () => {
    const offered: ChipState = {
      kind: 'offered',
      call: SYNC,
      app: 'Chrome',
      offeredAt: START,
      isJoined: false,
      reminder: null,
    };
    const views: ReadonlyArray<TranscribeView> = [
      transcribing({}),
      { kind: 'notice', meetingKey: 'acme-review', noticeText: 'Heads up' },
      { kind: 'saved', title: 'Acme review', meetingKey: 'acme-review', minutes: 41 },
    ];

    for (const transcribe of views) {
      expect(viewOf({ state: offered, transcribe })).toBe(transcribe);
    }
  });
});
