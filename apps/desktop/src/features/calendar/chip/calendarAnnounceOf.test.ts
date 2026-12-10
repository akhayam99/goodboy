import { describe, expect, it } from 'vitest';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { calendarAnnounceOf } from './calendarAnnounceOf';
import type { ChipCall } from './callChipTypes';

const START = Date.UTC(2026, 11, 10, 10, 0);

const CALL: ChipCall = {
  id: 'sync',
  title: 'Harborline sync',
  start: START,
  end: START + 30 * 60_000,
  key: { sourceId: null, eventUid: 'sync', occurrenceDate: 0 },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

describe('calendarAnnounceOf', () => {
  it('announces the start time, so a snoozed reminder never says one minute late', () => {
    expect(calendarAnnounceOf({ notice: { call: CALL, phase: 'countdown' } })).toBe(
      `Harborline sync starts at ${formatClock({ at: START })}`,
    );
  });

  it('asks to check a link it cannot trust', () => {
    expect(calendarAnnounceOf({ notice: { call: CALL, phase: 'check-link' } })).toBe(
      'Harborline sync: check the link before you open it',
    );
  });
});
