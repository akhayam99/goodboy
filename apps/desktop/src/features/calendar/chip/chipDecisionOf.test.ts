import { describe, expect, it } from 'vitest';
import type { TranscribeView } from './callChipTranscribeTypes';
import type { CallEnd } from './callEndOf';
import type { ChipView } from './callChipTypes';
import { chipDecisionOf } from './chipDecisionOf';

const MINUTE = 60_000;
const START = Date.UTC(2026, 10, 27, 10, 30);
const END = Date.UTC(2026, 10, 27, 11, 0);

type Transcribing = Extract<TranscribeView, { kind: 'transcribing' }>;

const transcribing = (overrides: Partial<Transcribing>): Transcribing => ({
  kind: 'transcribing',
  meetingKey: 'northwind-sync',
  phase: 'live',
  elapsedMs: 0,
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

const OVER: CallEnd = {
  reason: 'over',
  warnAt: END + 9 * MINUTE,
  stopAt: END + 10 * MINUTE,
};

const OFFERED: ChipView = {
  kind: 'offered',
  title: 'Zoom call, 10:30',
  app: 'Zoom',
  start: START,
  isOnCalendar: false,
  canJoin: false,
};

describe('chipDecisionOf', () => {
  it('is no decision for a running transcript, so the pill can stay hidden', () => {
    expect(chipDecisionOf({ view: transcribing({}), now: START + MINUTE })).toBeNull();
    expect(
      chipDecisionOf({ view: transcribing({ phase: 'paused', pauseCause: 'me' }), now: START }),
    ).toBeNull();
    expect(chipDecisionOf({ view: transcribing({ phase: 'writing' }), now: START })).toBeNull();
    expect(chipDecisionOf({ view: transcribing({ phase: 'waiting' }), now: START })).toBeNull();
  });

  it('asks only as the automatic end nears, and that card stays until answered', () => {
    const view = transcribing({ callEnd: OVER });
    expect(chipDecisionOf({ view, now: END + MINUTE })).toBeNull();
    expect(chipDecisionOf({ view, now: END + 9 * MINUTE })).toEqual({
      key: `cut:northwind-sync:${END + 10 * MINUTE}`,
      canClose: false,
    });
  });

  it('asks nothing while the text is saved after Stop, whatever the end clock says', () => {
    expect(
      chipDecisionOf({
        view: transcribing({ phase: 'writing', callEnd: OVER }),
        now: END + 9 * MINUTE,
      }),
    ).toBeNull();
  });

  it('asks when a call app reports the call over and I left', () => {
    const left: CallEnd = {
      reason: 'left',
      warnAt: START + 5 * MINUTE,
      stopAt: START + 7 * MINUTE,
    };
    expect(
      chipDecisionOf({
        view: transcribing({ phase: 'paused', pauseCause: 'left', callEnd: left }),
        now: START + 6 * MINUTE,
      }),
    ).toEqual({ key: `left:northwind-sync:${START + 5 * MINUTE}`, canClose: true });
  });

  it('asks for an app that only pauses, with no automatic end to count down', () => {
    expect(
      chipDecisionOf({
        view: transcribing({ phase: 'paused', pauseCause: 'left' }),
        now: START,
      }),
    ).toEqual({ key: 'left:northwind-sync:0', canClose: true });
  });

  it('asks when a source is lost or the capture failed, whatever the clock', () => {
    for (const phase of ['failed', 'mic-only', 'call-only'] as const) {
      expect(chipDecisionOf({ view: transcribing({ phase }), now: START })).toEqual({
        key: `error:northwind-sync:${phase}`,
        canClose: true,
      });
    }
  });

  it('puts the automatic end over a lost source, so a closed error never hides the countdown', () => {
    for (const phase of ['mic-only', 'call-only'] as const) {
      const view = transcribing({ phase, callEnd: OVER });
      expect(chipDecisionOf({ view, now: END + MINUTE })?.key).toBe(
        `error:northwind-sync:${phase}`,
      );
      expect(chipDecisionOf({ view, now: END + 9 * MINUTE })).toEqual({
        key: `cut:northwind-sync:${END + 10 * MINUTE}`,
        canClose: false,
      });
    }
  });

  it('gives each cut its own key so a closed warning does not hide the next one', () => {
    const first = chipDecisionOf({ view: transcribing({ callEnd: OVER }), now: END + 9 * MINUTE });
    const later = chipDecisionOf({
      view: transcribing({
        callEnd: { reason: 'over', warnAt: END + 39 * MINUTE, stopAt: END + 40 * MINUTE },
      }),
      now: END + 39 * MINUTE,
    });
    expect(first?.key).not.toBe(later?.key);
  });

  it('never lets the message or the model step be closed from the window', () => {
    const notice: ChipView = { kind: 'notice', meetingKey: 'northwind-sync', noticeText: 'Hi' };
    const model: ChipView = { kind: 'model', percent: 38 };
    expect(chipDecisionOf({ view: notice, now: START })).toEqual({
      key: 'notice:northwind-sync',
      canClose: false,
    });
    expect(chipDecisionOf({ view: model, now: START })).toEqual({ key: 'model', canClose: false });
  });

  it('lets the offer, the saved card, a failure and the calendar cards be closed', () => {
    const views: ReadonlyArray<ChipView> = [
      OFFERED,
      { kind: 'saved', title: 'Northwind sync', meetingKey: 'northwind-sync', minutes: 41 },
      { kind: 'fault', title: "Couldn't do that", reason: 'northwind is down', retry: null },
      { kind: 'soon', title: 'Northwind sync', start: START, canJoin: true, recording: null },
      {
        kind: 'countdown',
        title: 'Northwind sync',
        start: START,
        canJoin: true,
        canTranscribe: true,
        recording: null,
      },
      { kind: 'check-link', title: 'Northwind sync', host: 'meet.google.com' },
    ];
    for (const view of views) {
      expect(chipDecisionOf({ view, now: START })?.canClose).toBe(true);
    }
  });

  it('gives a new failure its own key, so it shows after an older one was closed', () => {
    const first = chipDecisionOf({
      view: { kind: 'fault', title: "Couldn't do that", reason: 'northwind is down', retry: null },
      now: START,
    });
    const next = chipDecisionOf({
      view: { kind: 'fault', title: "Couldn't do that", reason: 'acme is down', retry: null },
      now: START,
    });
    expect(first?.key).not.toBe(next?.key);
  });

  it('names an offer by its call and start so the next call offers again', () => {
    const first = chipDecisionOf({ view: OFFERED, now: START });
    const next = chipDecisionOf({ view: { ...OFFERED, start: END }, now: END });
    expect(first?.key).not.toBe(next?.key);
  });
});

describe('chipDecisionOf reminders', () => {
  it('marks a meeting reminder so Goodboy can show it as a toast when it is in front', () => {
    const soon = chipDecisionOf({
      view: {
        kind: 'soon',
        title: 'Harborline sync',
        start: START,
        canJoin: false,
        recording: null,
      },
      now: START,
    });
    const offered = chipDecisionOf({ view: OFFERED, now: START });

    expect(soon?.isReminder).toBe(true);
    expect(offered?.isReminder).not.toBe(true);
  });
});
