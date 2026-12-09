import { describe, expect, it } from 'vitest';
import type { OpenDrawer } from '../state';
import { calendarEntryOf } from './calendarEntryOf';

const EVENT: OpenDrawer = {
  kind: 'calendar-event',
  sessionId: null,
  payload: { eventId: 'Northwind sync' },
};
const TERMINAL: OpenDrawer = { kind: 'browser', sessionId: null, payload: null };

describe('calendarEntryOf', () => {
  it('reads the calendar drawer on top', () => {
    expect(calendarEntryOf({ state: { drawer: EVENT, drawerBack: null } })).toBe(EVENT);
  });

  it('finds the calendar drawer behind a workspace tool', () => {
    expect(calendarEntryOf({ state: { drawer: TERMINAL, drawerBack: EVENT } })).toBe(EVENT);
  });

  it('returns null when no calendar drawer is open', () => {
    expect(calendarEntryOf({ state: { drawer: TERMINAL, drawerBack: null } })).toBeNull();
    expect(calendarEntryOf({ state: { drawer: null, drawerBack: null } })).toBeNull();
  });
});
