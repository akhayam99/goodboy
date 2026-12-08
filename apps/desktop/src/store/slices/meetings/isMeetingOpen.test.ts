import { describe, expect, it } from 'vitest';
import { brandId, type MeetingId } from '@goodboy/types';
import type { AppState } from '../../types';
import type { OpenDrawer } from '../drawer/state';
import { isMeetingOpen } from './isMeetingOpen';

const MEETING = brandId<MeetingId>({ value: 'meeting-northwind' });
const OTHER = brandId<MeetingId>({ value: 'meeting-harborline' });

const meetingDrawer: OpenDrawer = {
  kind: 'calendar-meeting',
  sessionId: null,
  payload: { meetingId: MEETING, tab: 'notes', fromEventId: null },
};
const LIST: AppState['meetingsView'] = { kind: 'list' };
const browser: OpenDrawer = { kind: 'browser', sessionId: null, payload: null };

describe('isMeetingOpen', () => {
  it('is open in the drawer behind a workspace tool', () => {
    const state = { meetingsView: LIST, drawer: browser, drawerBack: meetingDrawer };
    expect(isMeetingOpen({ state, meetingId: MEETING })).toBe(true);
  });

  it('is closed for another meeting', () => {
    const state = { meetingsView: LIST, drawer: null, drawerBack: meetingDrawer };
    expect(isMeetingOpen({ state, meetingId: OTHER })).toBe(false);
  });
});
