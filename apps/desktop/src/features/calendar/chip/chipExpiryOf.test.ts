import { describe, expect, it } from 'vitest';
import type { ChipView } from './callChipTypes';
import { chipExpiryOf } from './chipExpiryOf';

const START = Date.UTC(2026, 10, 27, 10, 30);

const RECORDING_VIEWS: ReadonlyArray<ChipView> = [
  {
    kind: 'model',
    title: 'Northwind sync',
    text: 'Downloading the speech model, 38% of 574 MB',
    percent: 38,
    action: 'cancel',
    actionLabel: 'Cancel download',
  },
  { kind: 'notice', title: 'Northwind sync', meetingKey: 'northwind-sync', noticeText: 'Heads up' },
  {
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
  },
  {
    kind: 'saved',
    title: 'Northwind sync',
    meetingKey: 'northwind-sync',
    minutes: 41,
    isLeft: false,
  },
];

describe('chipExpiryOf', () => {
  it.each(RECORDING_VIEWS)('never expires the $kind view, however late it is', (view) => {
    expect(chipExpiryOf({ view, shownAt: 0 })).toBeNull();
    expect(chipExpiryOf({ view, shownAt: START + 24 * 60 * 60_000 })).toBeNull();
  });

  it('never hides an offer on its own, the main window demotes it', () => {
    const view: ChipView = {
      kind: 'offered',
      app: 'Zoom',
      startedAt: START,
      matchedTitle: null,
    };

    expect(chipExpiryOf({ view, shownAt: START + 90_000 })).toBeNull();
  });

  it('still lets a snooze note and a started countdown go', () => {
    expect(
      chipExpiryOf({ view: { kind: 'snoozed', start: START, until: START }, shownAt: 10 }),
    ).toBe(4_010);
    expect(
      chipExpiryOf({
        view: {
          kind: 'countdown',
          title: 'Northwind sync',
          start: START,
          end: START + 30 * 60_000,
          host: 'meet.google.com',
          people: [],
        },
        shownAt: 0,
      }),
    ).toBe(START + 10 * 60_000);
  });
});
