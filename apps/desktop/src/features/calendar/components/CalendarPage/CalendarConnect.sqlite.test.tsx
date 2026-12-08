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
import {
  addCalendarSource,
  insertWorkspace,
  listCalendarRoles,
  listCalendarSources,
} from '@goodboy/db';
import {
  brandId,
  type CalendarInfo,
  type CalendarSource,
  type CalendarSourceId,
  type CalendarSourceRef,
  type WorkspaceId,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { DrawerHost } from '../../../../app/components/DrawerHost';
import { CalendarPage } from './index';

const LINK_ID = 'a3f09c2e5b7d41e8a6c0f2b4d8e1c3a5';
const LINK_SOURCE: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: LINK_ID }),
  kind: 'ics',
  label: 'Northwind team',
  host: 'calendar.northwind.example',
  createdAt: 10,
};
const MAC_SOURCE: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'src-this-mac' }),
  kind: 'eventkit',
  label: 'Calendars on this Mac',
  host: null,
  createdAt: 10,
};

type CalendarParams = {
  readonly sourceId: CalendarSourceId;
  readonly id: string;
  readonly title: string;
};

const calendarOf = ({ sourceId, id, title }: CalendarParams): CalendarInfo => ({
  id,
  sourceId,
  title,
  account: 'harborline.dev',
});

type ListArgs = {
  readonly sources: ReadonlyArray<CalendarSourceRef>;
};

const listTwoCalendars = ({ sources }: ListArgs) => ({
  items: sources.flatMap((source) => [
    calendarOf({ sourceId: source.id, id: 'work', title: 'Work' }),
    calendarOf({ sourceId: source.id, id: 'personal', title: 'Personal' }),
  ]),
  failedSources: [],
});

const NO_EVENTS = () => ({ items: [], failedSources: [] });

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const onMac = () => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15',
  );
};

const onLinux = () => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
  );
};

const renderPage = () =>
  render(
    <>
      <CalendarPage workspaceId={workspaceId} />
      <DrawerHost />
    </>,
  );

const invokedWith = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command).map(([, args]) => args);

const storedSources = () => listCalendarSources({ db: storySqlite() });

const macButton = () => screen.findByRole('button', { name: "Use this Mac's calendars" });

const linkButton = () => screen.findByRole('button', { name: 'Add a calendar link' });

const connectLinkButton = () => screen.getByRole('button', { name: 'Connect calendar' });

const openLinkForm = async () => {
  fireEvent.click(await linkButton());
  await screen.findByRole('form', { name: 'Add a calendar link' });
};

const typeLink = (value: string) => {
  fireEvent.change(screen.getByLabelText('Calendar link'), { target: { value } });
};

const submitCount = () => document.body.querySelectorAll('button[type="submit"]').length;

describe('connecting a calendar on the calendar page', () => {
  it('offers the Mac and the link as two quiet actions, with no form open', async () => {
    onMac();
    stubStoryInvoke({ calendar_access_state: 'not-determined', calendar_list_events: NO_EVENTS });
    renderPage();

    await screen.findByRole('heading', { name: 'Connect a calendar' });
    await macButton();
    await linkButton();
    expect(screen.queryByLabelText('Calendar link')).toBeNull();
    expect(screen.queryByRole('tablist', { name: 'Source' })).toBeNull();
    expect(submitCount()).toBe(0);
  });

  it('shows the System Settings notice when macOS denies access, and keeps nothing', async () => {
    onMac();
    stubStoryInvoke({
      calendar_access_state: 'not-determined',
      calendar_request_access: 'denied',
      open_privacy_settings: null,
      calendar_list_events: NO_EVENTS,
    });
    renderPage();

    fireEvent.click(await macButton());

    await screen.findByText('macOS kept calendar access off.');
    expect(await storedSources()).toEqual([]);
    expect(useAppStore.getState().calendarSources).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Open System Settings' }));
    await waitFor(() =>
      expect(invokedWith('open_privacy_settings')).toEqual([{ pane: 'calendars' }]),
    );
  });

  it('shows the denied notice on open and connects on the retry once access is on', async () => {
    onMac();
    let access = 'denied';
    stubStoryInvoke({
      calendar_access_state: () => access,
      calendar_request_access: () => access,
      calendar_list_calendars: listTwoCalendars,
      calendar_list_events: NO_EVENTS,
    });
    renderPage();

    await screen.findByText('macOS kept calendar access off.');
    access = 'granted';
    fireEvent.click(await macButton());

    await screen.findByRole('button', { name: 'Disconnect calendars' });
    expect((await storedSources()).map((source) => source.kind)).toEqual(['eventkit']);
    expect(screen.queryByText('macOS kept calendar access off.')).toBeNull();
  });

  it('says a device profile blocks access and offers the link instead', async () => {
    onMac();
    stubStoryInvoke({ calendar_access_state: 'restricted', calendar_list_events: NO_EVENTS });
    renderPage();

    await screen.findByText('Calendar access is blocked on this Mac.');
    expect(screen.queryByRole('button', { name: "Use this Mac's calendars" })).toBeNull();
    await linkButton();
  });

  it('never asks macOS for access before the click', async () => {
    onMac();
    stubStoryInvoke({ calendar_access_state: 'not-determined', calendar_list_events: NO_EVENTS });
    renderPage();

    await macButton();
    expect(invokedWith('calendar_request_access')).toEqual([]);
  });

  it('shows the failure and a retry when the Mac connection is not saved', async () => {
    onMac();
    stubStoryInvoke({
      calendar_access_state: 'not-determined',
      calendar_request_access: 'granted',
      calendar_list_calendars: listTwoCalendars,
      calendar_list_events: NO_EVENTS,
    });
    const db = storySqlite();
    const original = db.execute.bind(db);
    const execute = vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
      if (sql.includes('INSERT INTO calendar_sources')) {
        throw new Error('disk unavailable');
      }
      return original(sql, params);
    });
    renderPage();

    fireEvent.click(await macButton());

    await screen.findByText("The calendar wasn't saved. Try again.");
    expect(await storedSources()).toEqual([]);
    execute.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByRole('button', { name: 'Disconnect calendars' });
    expect((await storedSources()).map((source) => source.kind)).toEqual(['eventkit']);
  });

  it('refuses a link that is not https and keeps nothing', async () => {
    onMac();
    stubStoryInvoke({ calendar_access_state: 'granted', calendar_list_events: NO_EVENTS });
    renderPage();

    await openLinkForm();
    typeLink('http://calendar.northwind.example/ical/basic.ics');
    fireEvent.click(connectLinkButton());

    await screen.findByText('Only https links are kept. Use the https address of the calendar.');
    expect(screen.getByLabelText('Calendar link').getAttribute('aria-invalid')).toBe('true');
    expect(invokedWith('calendar_ics_add')).toEqual([]);
    expect(await storedSources()).toEqual([]);
  });

  it('shows the reason a link cannot be read and lets the user retry', async () => {
    onLinux();
    let isReachable = false;
    stubStoryInvoke({
      calendar_ics_add: () => {
        if (!isReachable) {
          throw { kind: 'fetch', message: 'calendar.northwind.example did not answer.' };
        }
        return { id: LINK_ID, label: 'Northwind team', host: 'calendar.northwind.example' };
      },
      calendar_list_calendars: listTwoCalendars,
      calendar_list_events: NO_EVENTS,
    });
    renderPage();

    await openLinkForm();
    typeLink('https://calendar.northwind.example/ical/basic.ics');
    fireEvent.click(connectLinkButton());

    await screen.findByText('calendar.northwind.example did not answer.');
    expect(await storedSources()).toEqual([]);
    isReachable = true;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByRole('button', { name: 'Disconnect calendars' });
    expect(await storedSources()).toEqual([expect.objectContaining({ id: LINK_ID })]);
  });

  it('offers only the calendar link away from macOS', async () => {
    onLinux();
    stubStoryInvoke({ calendar_list_events: NO_EVENTS });
    renderPage();

    await linkButton();
    expect(screen.queryByRole('button', { name: "Use this Mac's calendars" })).toBeNull();
    expect(invokedWith('calendar_access_state')).toEqual([]);
  });

  it('connects a link, opens the calendars it found and saves a role per calendar', async () => {
    onLinux();
    stubStoryInvoke({
      calendar_ics_add: {
        id: LINK_ID,
        label: 'Northwind team',
        host: 'calendar.northwind.example',
      },
      calendar_list_calendars: listTwoCalendars,
      calendar_list_events: NO_EVENTS,
    });
    renderPage();

    await openLinkForm();
    typeLink('https://calendar.northwind.example/ical/basic.ics');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Northwind team' } });
    fireEvent.click(connectLinkButton());

    const personal = await screen.findByRole('tablist', { name: 'Personal shows' });
    expect(invokedWith('calendar_ics_add')).toEqual([
      { label: 'Northwind team', url: 'https://calendar.northwind.example/ical/basic.ics' },
    ]);
    expect(await storedSources()).toEqual([expect.objectContaining({ id: LINK_ID, kind: 'ics' })]);

    fireEvent.click(within(personal).getByRole('tab', { name: 'Busy only' }));

    await waitFor(async () =>
      expect(await listCalendarRoles({ db: storySqlite() })).toEqual([
        { sourceId: LINK_ID, calendarId: 'personal', role: 'busy' },
      ]),
    );
    const work = screen.getByRole('tablist', { name: 'Work shows' });
    expect(within(work).getByRole('tab', { name: 'Show' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('connects the Mac in one click and lists its calendars to choose from', async () => {
    onMac();
    stubStoryInvoke({
      calendar_access_state: 'not-determined',
      calendar_request_access: 'granted',
      calendar_list_calendars: listTwoCalendars,
      calendar_list_events: NO_EVENTS,
    });
    renderPage();

    fireEvent.click(await macButton());

    await screen.findByRole('button', { name: 'Disconnect calendars' });
    const [stored] = await storedSources();
    expect(stored?.kind).toBe('eventkit');
    expect(await listCalendarRoles({ db: storySqlite() })).toEqual([]);
    const personal = await screen.findByRole('tablist', { name: 'Personal shows' });
    fireEvent.click(within(personal).getByRole('tab', { name: 'Hide' }));

    await waitFor(async () =>
      expect(await listCalendarRoles({ db: storySqlite() })).toEqual([
        { sourceId: stored?.id, calendarId: 'personal', role: 'hide' },
      ]),
    );
  });

  it('takes the link off the Keychain when the calendar row is not saved', async () => {
    onLinux();
    stubStoryInvoke({
      calendar_ics_add: {
        id: LINK_ID,
        label: 'Northwind team',
        host: 'calendar.northwind.example',
      },
      calendar_ics_remove: null,
      calendar_list_events: NO_EVENTS,
    });
    const db = storySqlite();
    const original = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
      if (sql.includes('INSERT INTO calendar_sources')) {
        throw new Error('disk unavailable');
      }
      return original(sql, params);
    });
    renderPage();

    await openLinkForm();
    typeLink('https://calendar.northwind.example/ical/basic.ics');
    fireEvent.click(connectLinkButton());

    await screen.findByText("The calendar wasn't saved, and its link was taken off the Keychain.");
    expect(invokedWith('calendar_ics_remove')).toEqual([{ id: LINK_ID }]);
    expect(screen.getByRole('button', { name: 'Retry' }).getAttribute('type')).toBe('submit');
  });
});

type SeedParams = {
  readonly source: CalendarSource;
};

const seed = async ({ source }: SeedParams): Promise<void> => {
  await addCalendarSource({ db: storySqlite(), source });
};

describe('a connected calendar on the calendar page', () => {
  const openSources = async () => {
    fireEvent.click(await screen.findByRole('button', { name: /^Calendars/ }));
    await screen.findByRole('dialog', { name: 'Calendars' });
  };

  const openAddDrawer = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Add a calendar' }));
    await screen.findByRole('region', { name: 'Add a calendar' });
    expect(useAppStore.getState().drawer?.kind).toBe('calendar-add');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Calendars' })).toBeNull());
  };

  it('lists the Mac as a row with its calendars and keeps the link form shut', async () => {
    onMac();
    await seed({ source: MAC_SOURCE });
    stubStoryInvoke({
      calendar_list_calendars: listTwoCalendars,
      calendar_list_events: NO_EVENTS,
      calendar_access_state: 'granted',
    });
    renderPage();

    await openSources();

    const row = await screen.findByRole('dialog', { name: 'Calendars' });
    within(row).getByText('Calendars on this Mac');
    await screen.findByRole('tablist', { name: 'Work shows' });
    await screen.findByRole('button', { name: 'Add a calendar' });
    expect(screen.queryByRole('button', { name: 'Add a calendar link' })).toBeNull();
    expect(screen.queryByLabelText('Calendar link')).toBeNull();
    expect(screen.queryByRole('tablist', { name: 'Source' })).toBeNull();
    expect(screen.queryByRole('button', { name: "Use this Mac's calendars" })).toBeNull();
    expect(submitCount()).toBe(0);
  });

  it('opens the calendars in a popover outside the page and closes it on Esc and a click elsewhere', async () => {
    onMac();
    await seed({ source: MAC_SOURCE });
    stubStoryInvoke({
      calendar_list_calendars: listTwoCalendars,
      calendar_list_events: NO_EVENTS,
      calendar_access_state: 'granted',
    });
    const { container } = renderPage();
    const trigger = await screen.findByRole('button', { name: /^Calendars/ });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    await openSources();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const popover = screen.getByRole('dialog', { name: 'Calendars' });
    expect(container.contains(popover)).toBe(false);
    expect(container.querySelector('[data-calendar-sources]')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Calendars' })).toBeNull());
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    await openSources();
    fireEvent.mouseDown(document.body);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Calendars' })).toBeNull());
  });

  it('opens the link form only on click, with its one filled button', async () => {
    onMac();
    await seed({ source: MAC_SOURCE });
    stubStoryInvoke({
      calendar_list_calendars: listTwoCalendars,
      calendar_list_events: NO_EVENTS,
      calendar_access_state: 'granted',
    });
    renderPage();
    await openSources();
    await openAddDrawer();

    await openLinkForm();

    expect(submitCount()).toBe(1);
    expect(screen.queryByRole('button', { name: 'Add a calendar link' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await linkButton();
    expect(submitCount()).toBe(0);
  });

  it('adds a link next to the Mac and shows both rows', async () => {
    onMac();
    await seed({ source: MAC_SOURCE });
    stubStoryInvoke({
      calendar_ics_add: {
        id: LINK_ID,
        label: 'Northwind team',
        host: 'calendar.northwind.example',
      },
      calendar_list_calendars: listTwoCalendars,
      calendar_list_events: NO_EVENTS,
      calendar_access_state: 'granted',
    });
    renderPage();
    await openSources();
    await openAddDrawer();

    await openLinkForm();
    typeLink('https://calendar.northwind.example/ical/basic.ics');
    fireEvent.click(connectLinkButton());

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Add a calendar' })).toBeNull(),
    );
    await openSources();
    await screen.findByText('Calendar link');
    expect((await storedSources()).map((source) => source.kind).sort()).toEqual([
      'eventkit',
      'ics',
    ]);
  });

  it('removes the Keychain entry, the source and its roles, then offers to connect again', async () => {
    onLinux();
    await seed({ source: LINK_SOURCE });
    stubStoryInvoke({
      calendar_list_calendars: listTwoCalendars,
      calendar_ics_remove: null,
      calendar_list_events: NO_EVENTS,
    });
    renderPage();
    await openSources();

    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect calendars' }));
    await screen.findByText('Disconnect Northwind team?');
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect calendars' }));

    await waitFor(() => expect(invokedWith('calendar_ics_remove')).toEqual([{ id: LINK_ID }]));
    await waitFor(async () => expect(await storedSources()).toEqual([]));
    await screen.findByRole('heading', { name: 'Connect a calendar' });
  });

  it('keeps the calendar and shows why when the Keychain refuses', async () => {
    onLinux();
    await seed({ source: LINK_SOURCE });
    stubStoryInvoke({
      calendar_list_calendars: listTwoCalendars,
      calendar_ics_remove: () => {
        throw { kind: 'keychain', message: 'The Keychain is locked.' };
      },
      calendar_list_events: NO_EVENTS,
    });
    renderPage();
    await openSources();

    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect calendars' }));
    await screen.findByText('Disconnect Northwind team?');
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect calendars' }));

    await screen.findByText('The Keychain is locked.');
    expect(await storedSources()).toEqual([expect.objectContaining({ id: LINK_ID })]);
    expect(useAppStore.getState().calendarSources).toEqual([
      expect.objectContaining({ id: LINK_ID }),
    ]);
  });
});
