// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace, listCalendarSources } from '@goodboy/db';
import {
  brandId,
  type CalendarEvent,
  type CalendarSource,
  type CalendarSourceId,
  type WorkspaceId,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { CalendarPage } from './index';

const MAC: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'src-this-mac' }),
  kind: 'eventkit',
  label: 'This Mac',
  host: null,
  createdAt: 10,
};

const MIDDAY = new Date(2026, 11, 2, 12, 0);

const todayAt = ({ hour }: { readonly hour: number }): number => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour).getTime();
};

const TODAY_NOON = todayAt({ hour: 12 });

const REVIEW: CalendarEvent = {
  id: 'src-this-mac:review:1',
  sourceId: MAC.id,
  calendarId: 'harborline',
  uid: 'review@harborline',
  title: 'payments-api review',
  start: todayAt({ hour: 0 }) + 60_000,
  end: todayAt({ hour: 0 }) + 3_600_000,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
};

const liveCallOf = (): CalendarEvent => ({
  ...REVIEW,
  id: 'src-this-mac:sync:1',
  uid: 'sync@harborline',
  title: 'Harborline sync',
  start: Date.now() - 5 * 60_000,
  end: Date.now() + 55 * 60_000,
  callLink: 'https://meet.example/harborline-sync',
  isCallLinkTrusted: true,
});

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const relaunch = (): void => {
  cleanup();
  useAppStore.setState({
    calendarSources: [],
    calendarRoles: [],
    calendarDay: null,
    calendarSourcesError: null,
    calendarEventsError: null,
    captureEntries: [],
  });
};

const showPage = () => render(<CalendarPage workspaceId={workspaceId} />);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TODAY_NOON);
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  await useAppStore.getState().addCalendarSource({ source: MAC });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the calendar page after a relaunch', () => {
  it('reads the stored connection and shows the meetings again', async () => {
    stubStoryInvoke({ calendar_list_events: () => ({ items: [REVIEW], failedSources: [] }) });
    relaunch();

    expect(await listCalendarSources({ db: storySqlite() })).toEqual([MAC]);
    showPage();

    expect(await screen.findByText('payments-api review')).toBeTruthy();
    expect(screen.queryByText('Connect a calendar')).toBeNull();
    expect(useAppStore.getState().calendarSources).toEqual([MAC]);
  });

  it('says plainly that macOS closed access, and reads again after Reconnect', async () => {
    let isGranted = false;
    stubStoryInvoke({
      calendar_list_events: () =>
        isGranted
          ? { items: [REVIEW], failedSources: [] }
          : {
              items: [],
              failedSources: [
                { sourceId: MAC.id, kind: 'no_access', message: 'Goodboy has no access' },
              ],
            },
      calendar_request_access: () => {
        isGranted = true;
        return 'granted';
      },
    });
    relaunch();
    showPage();

    expect(await screen.findByText('Calendar access is off')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reconnect' }));

    expect(await screen.findByText('payments-api review')).toBeTruthy();
    expect(screen.queryByText('Calendar access is off')).toBeNull();
  });

  it('points to System Settings when macOS still refuses', async () => {
    stubStoryInvoke({
      calendar_list_events: () => ({
        items: [],
        failedSources: [{ sourceId: MAC.id, kind: 'no_access', message: 'no access' }],
      }),
      calendar_request_access: () => 'denied',
    });
    relaunch();
    showPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Reconnect' }));

    expect(await screen.findByText('Calendar access is off')).toBeTruthy();
    screen.getByText('Allow Goodboy in System Settings, Privacy and Security.');
  });

  it('shows a failed read with Retry, never a grid that looks fine', async () => {
    let calls = 0;
    stubStoryInvoke({
      calendar_list_events: () => {
        calls += 1;
        if (calls === 1) {
          throw new Error('the calendar service stopped');
        }
        return { items: [REVIEW], failedSources: [] };
      },
    });
    relaunch();
    showPage();

    expect(await screen.findByText("Couldn't load your meetings")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('payments-api review')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Couldn't load your meetings")).toBeNull());
  });

  it('shows a failed read of the stored connection, not Connect a calendar', async () => {
    const db = storySqlite();
    const original = db.select.bind(db);
    const select = vi.spyOn(db, 'select').mockImplementation(async (sql, params) => {
      if (sql.includes('calendar_sources')) {
        throw new Error('database is locked');
      }
      return original(sql, params);
    });
    relaunch();
    showPage();

    expect(await screen.findByText("Couldn't load your calendar connections")).toBeTruthy();
    expect(screen.queryByText('Connect a calendar')).toBeNull();

    select.mockRestore();
    stubStoryInvoke({ calendar_list_events: () => ({ items: [REVIEW], failedSources: [] }) });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('payments-api review')).toBeTruthy();
  });
});

const BIRTHDAY: CalendarEvent = {
  ...REVIEW,
  id: 'src-this-mac:birthday:1',
  calendarId: 'birthdays',
  uid: 'birthday@northwind',
  title: 'Ana Acme birthday',
  start: todayAt({ hour: 0 }),
  end: todayAt({ hour: 23 }) + 3_599_000,
  isAllDay: true,
};

const showWeek = () => fireEvent.click(screen.getByRole('tab', { name: 'Week' }));

describe('every way the week can look empty after a relaunch', () => {
  it('draws an all-day event in the strip of its day, not an empty week', async () => {
    stubStoryInvoke({ calendar_list_events: () => ({ items: [BIRTHDAY], failedSources: [] }) });
    relaunch();
    showPage();
    await screen.findByText('Ana Acme birthday');

    showWeek();

    const strip = await screen.findByRole('button', { name: 'All day Ana Acme birthday' });
    expect(strip).toBeTruthy();
    expect(screen.queryByText('Nothing on these days')).toBeNull();
    screen.getByRole('group', { name: 'Week' });
  });

  it('draws the empty grid when no calendar has a meeting', async () => {
    stubStoryInvoke({ calendar_list_events: () => ({ items: [], failedSources: [] }) });
    relaunch();
    showPage();

    expect(await screen.findByRole('group', { name: 'Week' })).toBeTruthy();
    expect(screen.queryByText('Nothing on these days')).toBeNull();
  });

  it('draws nothing until the first answer lands, never Nothing planned', async () => {
    let isRequested = false;
    let release: (list: { items: Array<CalendarEvent>; failedSources: [] }) => void = () =>
      undefined;
    stubStoryInvoke({
      calendar_list_events: () =>
        new Promise((resolve) => {
          isRequested = true;
          release = resolve;
        }),
    });
    relaunch();
    showPage();

    expect(screen.queryByText('Nothing planned')).toBeNull();
    expect(screen.queryByText('Reading your calendar')).toBeNull();
    await waitFor(() => expect(isRequested).toBe(true));
    release({ items: [REVIEW], failedSources: [] });

    expect(await screen.findByText('payments-api review')).toBeTruthy();
  });

  it('reads again instead of showing the days of another week', async () => {
    stubStoryInvoke({
      calendar_list_events: () => new Promise(() => undefined),
    });
    relaunch();
    useAppStore.setState({
      calendarDay: {
        range: { from: 0, to: 1_000 },
        events: [REVIEW],
        cancelled: [],
        hiddenCount: 0,
        failedSources: [],
      },
    });
    showPage();

    expect(screen.queryByText('payments-api review')).toBeNull();
  });

  it('names the calendars set to Hide, and Choose calendars opens them', async () => {
    await useAppStore.getState().setCalendarRole({
      entry: { sourceId: MAC.id, calendarId: 'harborline', role: 'hide' },
    });
    stubStoryInvoke({
      calendar_list_events: () => ({ items: [REVIEW], failedSources: [] }),
      calendar_list_calendars: () => ({
        items: [{ id: 'harborline', sourceId: MAC.id, title: 'Harborline', account: null }],
        failedSources: [],
      }),
    });
    relaunch();
    showPage();

    expect(await screen.findByText('1 meeting is hidden by your calendar settings')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Choose calendars' }));

    const panel = await screen.findByRole('dialog', { name: 'Calendars' });
    const harborline = await within(panel).findByRole('tablist', { name: 'Harborline shows' });
    expect(
      within(harborline).getByRole('tab', { name: 'Hide' }).getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('shows the failed read, not Nothing today, when no answer ever came', async () => {
    stubStoryInvoke({
      calendar_list_events: () => {
        throw new Error('the calendar service stopped');
      },
    });
    relaunch();
    showPage();

    expect(await screen.findByText("Couldn't load your meetings")).toBeTruthy();
    expect(screen.queryByText('Nothing today')).toBeNull();
    expect(screen.queryByText('Reading your calendar')).toBeNull();
  });
});

describe('the calendar head', () => {
  it('is one row with no description, no meta line and no month rail', async () => {
    stubStoryInvoke({ calendar_list_events: () => ({ items: [], failedSources: [] }) });
    relaunch();
    showPage();

    await screen.findByRole('button', { name: 'Meetings' });
    expect(document.querySelectorAll('[data-slot="pane-title-row"]')).toHaveLength(1);
    expect(document.querySelector('[data-slot="pane-description"]')).toBeNull();
    expect(document.querySelector('[data-slot="pane-meta"]')).toBeNull();
    expect(document.querySelector('[data-slot="pane-toolbar"]')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Month' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Your list|Notes/ })).toBeNull();
    expect(screen.queryByLabelText('Add a reminder')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Calendars' })).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Today' })).not.toBeNull();
  });
});

describe('the now and next line', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(MIDDAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('names the live call and joins it from the line', async () => {
    stubStoryInvoke({
      calendar_list_events: () => ({ items: [liveCallOf()], failedSources: [] }),
      open_url: () => null,
    });
    relaunch();
    showPage();

    const line = await screen.findByRole('group', { name: 'Now and next' });
    within(line).getByText('Now');
    within(line).getByText('Harborline sync');
    within(line).getByText('ends in 55m');
    fireEvent.click(within(line).getByRole('button', { name: /^Join Harborline sync/ }));

    await waitFor(() =>
      expect(storySpies.tauriInvoke).toHaveBeenCalledWith('open_url', {
        url: 'https://meet.example/harborline-sync',
      }),
    );
  });

  it('turns to tomorrow when today is done', async () => {
    const tomorrow: CalendarEvent = {
      ...REVIEW,
      id: 'src-this-mac:cascadia:1',
      uid: 'cascadia@harborline',
      title: 'Cascadia review',
      start: todayAt({ hour: 33 }),
      end: todayAt({ hour: 34 }),
    };
    stubStoryInvoke({
      calendar_list_events: () => ({ items: [REVIEW, tomorrow], failedSources: [] }),
    });
    relaunch();
    showPage();

    const line = await screen.findByRole('group', { name: 'Now and next' });
    within(line).getByText('Tomorrow');
    within(line).getByText('Cascadia review');
    expect(within(line).queryByRole('button')).toBeNull();
  });

  it('is gone when today is not on screen, and back with Today', async () => {
    stubStoryInvoke({
      calendar_list_events: () => ({ items: [liveCallOf()], failedSources: [] }),
    });
    relaunch();
    showPage();
    await screen.findByRole('group', { name: 'Now and next' });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Now and next' })).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));

    await screen.findByRole('group', { name: 'Now and next' });
  });
});

describe('a card in the week grid', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(MIDDAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a live call with its state and joins it from the card', async () => {
    stubStoryInvoke({
      calendar_list_events: () => ({ items: [liveCallOf()], failedSources: [] }),
      open_url: () => null,
    });
    relaunch();
    showPage();

    const card = await screen.findByRole('button', { name: /Harborline sync Live$/ });
    within(card).getByRole('img', { name: 'Live' });

    fireEvent.click(screen.getByRole('button', { name: 'Join Harborline sync' }));

    await waitFor(() =>
      expect(storySpies.tauriInvoke).toHaveBeenCalledWith('open_url', {
        url: 'https://meet.example/harborline-sync',
      }),
    );
  });

  it('keeps a meeting you declined struck through with no Join', async () => {
    stubStoryInvoke({
      calendar_list_events: () => ({
        items: [
          {
            ...liveCallOf(),
            attendees: [{ name: 'Ana Acme', status: 'declined', isOrganizer: false, isYou: true }],
          },
        ],
        failedSources: [],
      }),
    });
    relaunch();
    showPage();

    const card = await screen.findByRole('button', { name: /Harborline sync Declined$/ });
    expect(card.querySelector('.line-through')?.textContent).toBe('Harborline sync');
    expect(screen.queryByRole('button', { name: 'Join Harborline sync' })).toBeNull();
  });

  it('shows a cancelled meeting struck through, quiet, with no Join', async () => {
    stubStoryInvoke({
      calendar_list_events: () => ({
        items: [{ ...liveCallOf(), status: 'cancelled' }],
        failedSources: [],
      }),
    });
    relaunch();
    showPage();

    const card = await screen.findByRole('button', { name: /Harborline sync Cancelled$/ });
    expect(card.querySelector('.line-through')?.textContent).toBe('Harborline sync');
    expect(screen.queryByRole('button', { name: 'Join Harborline sync' })).toBeNull();
    expect(useAppStore.getState().calendarDay?.events).toEqual([]);
    expect(useAppStore.getState().calendarDay?.cancelled).toHaveLength(1);
  });
});
