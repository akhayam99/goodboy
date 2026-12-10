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
  title: 'Northwind sync',
  meetingKey: 'northwind-sync',
  phase: 'live',
  elapsedMs: 0,
  runningSince: START,
  callEnd: null,
  pauseCause: null,
  isMicPaused: false,
  micLine: null,
  keepGoingUntil: null,
  note: null,
  canReturn: true,
  line: null,
  pane: null,
  ...overrides,
});

const OVER: CallEnd = {
  reason: 'over',
  hintAt: END,
  warnAt: END + 9 * MINUTE,
  stopAt: END + 10 * MINUTE,
};

describe('chipDecisionOf', () => {
  it('keeps a running transcript quiet, the header shows it', () => {
    expect(chipDecisionOf({ view: transcribing({}), now: START + MINUTE })).toBeNull();
    expect(
      chipDecisionOf({ view: transcribing({ phase: 'paused', pauseCause: 'me' }), now: START }),
    ).toBeNull();
    expect(chipDecisionOf({ view: transcribing({ phase: 'writing' }), now: START })).toBeNull();
    expect(chipDecisionOf({ view: transcribing({ phase: 'waiting' }), now: START })).toBeNull();
  });

  it('keeps a transcript quiet while the meeting is still on', () => {
    expect(chipDecisionOf({ view: transcribing({ callEnd: OVER }), now: END - 1 })).toBeNull();
  });

  it('asks once the meeting ended, and again as the automatic cut nears, which stays on until answered', () => {
    const view = transcribing({ callEnd: OVER });
    expect(chipDecisionOf({ view, now: END + MINUTE })).toEqual({
      key: `ended:northwind-sync:${END + 10 * MINUTE}`,
      canClose: true,
    });
    expect(chipDecisionOf({ view, now: END + 9 * MINUTE })).toEqual({
      key: `cut:northwind-sync:${END + 10 * MINUTE}`,
      canClose: false,
    });
  });

  it('keeps one key for the ended question while speech moves when it asks, so a closed question stays closed', () => {
    const early = transcribing({ callEnd: { ...OVER, hintAt: END + 3 * MINUTE } });
    const later = transcribing({ callEnd: { ...OVER, hintAt: END + 6 * MINUTE } });
    expect(chipDecisionOf({ view: early, now: END + MINUTE })).toBeNull();
    expect(chipDecisionOf({ view: early, now: END + 4 * MINUTE })?.key).toBe(
      chipDecisionOf({ view: later, now: END + 7 * MINUTE })?.key,
    );
  });

  it('asks nothing while the text is written after Stop, whatever the end clock says', () => {
    for (const now of [END + MINUTE, END + 9 * MINUTE]) {
      expect(
        chipDecisionOf({ view: transcribing({ phase: 'writing', callEnd: OVER }), now }),
      ).toBeNull();
    }
  });

  it('asks about the end at once for a transcript started after the meeting ended', () => {
    const view = transcribing({ callEnd: OVER, runningSince: END + 2 * MINUTE });
    expect(chipDecisionOf({ view, now: END + 2 * MINUTE })?.key).toBe(
      `ended:northwind-sync:${END + 10 * MINUTE}`,
    );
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
      expect(chipDecisionOf({ view, now: END + MINUTE })).toEqual({
        key: `error:northwind-sync:${phase}`,
        canClose: true,
      });
      expect(chipDecisionOf({ view, now: END + 9 * MINUTE })).toEqual({
        key: `cut:northwind-sync:${END + 10 * MINUTE}`,
        canClose: false,
      });
    }
  });

  it('gives each cut its own key so a closed warning does not hide the next one', () => {
    const view = transcribing({ callEnd: OVER });
    const first = chipDecisionOf({ view, now: END + 9 * MINUTE });
    const later = chipDecisionOf({
      view: transcribing({
        callEnd: { reason: 'over', warnAt: END + 39 * MINUTE, stopAt: END + 40 * MINUTE },
      }),
      now: END + 39 * MINUTE,
    });
    expect(first?.key).not.toBe(later?.key);
  });

  it('never lets the notice or the model step be closed', () => {
    const notice: ChipView = {
      kind: 'notice',
      title: 'Northwind sync',
      meetingKey: 'northwind-sync',
      noticeText: 'Heads up',
    };
    const model: ChipView = {
      kind: 'model',
      title: 'Northwind sync',
      text: 'Downloading the speech model, 38% of 574 MB',
      percent: 38,
      action: 'cancel',
      actionLabel: 'Cancel download',
    };
    expect(chipDecisionOf({ view: notice, now: START })).toEqual({
      key: 'notice:northwind-sync',
      canClose: false,
    });
    expect(chipDecisionOf({ view: model, now: START })).toEqual({ key: 'model', canClose: false });
  });

  it('lets the offer, the saved note and the calendar prompts be closed', () => {
    const views: ReadonlyArray<ChipView> = [
      { kind: 'offered', app: 'Zoom', startedAt: START, matchedTitle: null },
      {
        kind: 'saved',
        title: 'Northwind sync',
        meetingKey: 'northwind-sync',
        minutes: 41,
        isLeft: false,
      },
      { kind: 'soon', title: 'Northwind sync', start: START, host: 'meet.google.com', rows: [] },
      {
        kind: 'countdown',
        title: 'Northwind sync',
        start: START,
        end: END,
        host: 'meet.google.com',
        people: [],
      },
      { kind: 'check-link', title: 'Northwind sync', host: 'meet.google.com' },
    ];
    for (const view of views) {
      expect(chipDecisionOf({ view, now: START })?.canClose).toBe(true);
    }
  });

  it('is no decision for the quiet in-call view, a snoozed call or the notices held after a call', () => {
    const views: ReadonlyArray<ChipView> = [
      { kind: 'snoozed', start: START, until: START + 5 * MINUTE },
      {
        kind: 'in-call',
        title: 'Northwind sync',
        end: END,
        joinedAt: START,
        heldCount: 0,
        canTranscribe: true,
        canReturn: true,
      },
      { kind: 'after', start: START, end: END, rows: [] },
    ];
    for (const view of views) {
      expect(chipDecisionOf({ view, now: START })).toBeNull();
    }
  });

  it('names an offer by its app and start so the next call offers again', () => {
    const first = chipDecisionOf({
      view: { kind: 'offered', app: 'Zoom', startedAt: START, matchedTitle: null },
      now: START,
    });
    const next = chipDecisionOf({
      view: { kind: 'offered', app: 'Zoom', startedAt: END, matchedTitle: null },
      now: END,
    });
    expect(first?.key).not.toBe(next?.key);
  });
});

describe('chipDecisionOf reminders', () => {
  it('marks a meeting reminder so Goodboy can show it as a toast when it is in front', () => {
    const soon = chipDecisionOf({
      view: { kind: 'soon', title: 'Harborline sync', start: START, host: '', rows: [] },
      now: START,
    });
    const offered = chipDecisionOf({
      view: { kind: 'offered', app: 'Zoom', startedAt: START, matchedTitle: null },
      now: START,
    });

    expect(soon?.isReminder).toBe(true);
    expect(offered?.isReminder).not.toBe(true);
  });
});
