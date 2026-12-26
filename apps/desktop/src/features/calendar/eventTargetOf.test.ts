import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type CalendarEvent, type CalendarSourceId } from '@goodboy/types';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import { resolveActions } from '../actions/resolveActions';
import { EVENT_KIND } from '../actions/kinds/event';
import { useCallChipRecorderStore } from './chip/callChipRecorderStore';
import { joinMeeting } from './joinMeeting';
import { eventTargetOf } from './eventTargetOf';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('./joinMeeting', () => ({ joinMeeting: vi.fn(async () => undefined) }));

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.mocked(joinMeeting).mockClear();
  useCallChipRecorderStore.setState({ snapshot: null });
  useAppStore.setState({ meetingsList: [], calendarRoles: [] });
});

const NOW = Date.UTC(2026, 9, 2, 9, 30);
const HOUR = 3_600_000;

const eventOf = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'event-1',
  sourceId: brandId<CalendarSourceId>({ value: 'source-1' }),
  calendarId: 'calendar-1',
  uid: 'uid-1',
  title: 'Settlement review with Northwind',
  start: NOW - HOUR / 2,
  end: NOW + HOUR / 2,
  isAllDay: false,
  location: null,
  callLink: 'https://meet.example.test/settlement',
  isCallLinkTrusted: true,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
  ...overrides,
});

type TargetParams = {
  readonly event: CalendarEvent;
  readonly onOpen?: () => void;
};

const targetOf = ({ event, onOpen = vi.fn() }: TargetParams) =>
  eventTargetOf({ event, now: NOW, onOpen });

const labelsOf = (event: CalendarEvent): ReadonlyArray<string> => {
  const target = targetOf({ event });
  return target?.kind === 'event'
    ? resolveActions({ definitions: EVENT_KIND.actions, facts: target.facts }).map(
        (action) => action.label,
      )
    : [];
};

describe('the menu of a calendar event', () => {
  it('on now: Join call, Start transcribing, Copy link', () => {
    expect(labelsOf(eventOf({}))).toEqual(['Join call', 'Start transcribing', 'Copy link']);
  });

  it('later: Join call and Copy link', () => {
    expect(labelsOf(eventOf({ start: NOW + HOUR, end: NOW + 2 * HOUR }))).toEqual([
      'Join call',
      'Copy link',
    ]);
  });

  it('has no menu when it is busy only, with no link, or over with nothing kept', () => {
    expect(targetOf({ event: eventOf({ isBusyOnly: true, callLink: null }) })).toBeNull();
    expect(targetOf({ event: eventOf({ end: NOW - 1 }) })).toBeNull();
  });

  it('opens the event for a link from a host we do not know, and joins a known one', async () => {
    const onOpen = vi.fn();
    const unknown = targetOf({ event: eventOf({ isCallLinkTrusted: false }), onOpen });
    const known = targetOf({ event: eventOf({}), onOpen });
    if (unknown?.kind !== 'event' || known?.kind !== 'event') {
      throw new Error('the event has no menu');
    }

    await unknown.facts.onJoin();
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(joinMeeting).not.toHaveBeenCalled();

    await known.facts.onJoin();
    expect(joinMeeting).toHaveBeenCalledTimes(1);
  });
});
