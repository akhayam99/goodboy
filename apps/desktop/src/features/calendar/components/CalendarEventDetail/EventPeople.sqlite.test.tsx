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
import { insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type CalendarEvent,
  type CalendarGuest,
  type CalendarSource,
  type CalendarSourceId,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { EventPeople } from './EventPeople';

const MAC: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'src-this-mac' }),
  kind: 'eventkit',
  label: 'This Mac',
  host: null,
  createdAt: 10,
};

const LINK: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'src-harborline-link' }),
  kind: 'ics',
  label: 'Harborline',
  host: 'calendar.harborline.example',
  createdAt: 11,
};

const ANA: CalendarGuest = {
  name: 'Ana Acme',
  status: 'accepted',
  isOrganizer: true,
  isYou: false,
};
const BO: CalendarGuest = {
  name: 'Bo Northwind',
  status: 'declined',
  isOrganizer: false,
  isYou: false,
};
const NIA: CalendarGuest = {
  name: 'Nia Berg',
  status: 'accepted',
  isOrganizer: false,
  isYou: true,
};
const TEO: CalendarGuest = {
  name: 'Teo Cascadia',
  status: 'pending',
  isOrganizer: false,
  isYou: false,
};

type EventParams = {
  readonly id: string;
  readonly source?: CalendarSource;
  readonly attendees?: ReadonlyArray<CalendarGuest>;
};

const eventOf = ({
  id,
  source = MAC,
  attendees = [ANA, BO, NIA, TEO],
}: EventParams): CalendarEvent => ({
  id: `${source.id}:${id}:1000`,
  sourceId: source.id,
  calendarId: 'harborline',
  uid: id,
  title: 'Harborline weekly sync',
  start: 1_000,
  end: 2_000,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees,
  status: 'confirmed',
  isBusyOnly: false,
});

const PHOTO = 'data:image/jpeg;base64,/9j/4AE=';

type Deferred<T> = {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
};

const deferred = <T,>(): Deferred<T> => {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

const invokedWith = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command).map(([, args]) => args);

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

const turnOn = async () => {
  await useAppStore.getState().saveSetting('calendar.contactPhotos', 'on');
};

const guestNames = () =>
  within(screen.getByRole('region', { name: 'People' }))
    .getAllByRole('listitem')
    .map((row) => row.querySelector('[class*="truncate"]')?.textContent ?? '');

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: nextWorkspaceId() }) });
  await useAppStore.getState().addCalendarSource({ source: MAC });
  await useAppStore.getState().addCalendarSource({ source: LINK });
  onMac();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the people on an event card', () => {
  it('lists the organizer first, then the rest, then declined, and you last', async () => {
    stubStoryInvoke({ calendar_contacts_access_state: () => 'unsupported' });
    render(<EventPeople event={eventOf({ id: 'sync' })} />);

    await waitFor(() => expect(invokedWith('calendar_contacts_access_state').length).toBe(1));
    expect(guestNames()).toEqual(['Ana Acme', 'Teo Cascadia', 'Bo Northwind', 'You']);
    const people = screen.getByRole('region', { name: 'People' });
    within(people).getByText('Organizer');
    const declined = people.querySelector('[data-guest-status="declined"]');
    expect(declined?.textContent).toContain('Declined');
    expect(declined?.querySelector('.line-through')?.textContent).toBe('Bo Northwind');
  });

  it('keeps initials for a guest with no card', async () => {
    await turnOn();
    stubStoryInvoke({
      calendar_contacts_access_state: () => 'granted',
      calendar_guest_photos: () => [{ name: 'Ana Acme', photo: PHOTO }],
    });
    render(<EventPeople event={eventOf({ id: 'sync' })} />);

    await waitFor(() => expect(document.querySelectorAll('img').length).toBe(1));
    const people = screen.getByRole('region', { name: 'People' });
    expect(within(people).getAllByText('T').length).toBe(1);
    expect(invokedWith('calendar_contacts_request_access')).toEqual([]);
  });

  it('drops a late answer that belongs to another event', async () => {
    await turnOn();
    const first = deferred<ReadonlyArray<{ readonly name: string; readonly photo: string }>>();
    stubStoryInvoke({
      calendar_contacts_access_state: () => 'granted',
      calendar_guest_photos: (args: { readonly request: { readonly eventId: string } }) =>
        args.request.eventId.includes(':first:') ? first.promise : [],
    });
    const view = render(<EventPeople event={eventOf({ id: 'first' })} />);
    await waitFor(() => expect(invokedWith('calendar_guest_photos').length).toBe(1));

    view.rerender(<EventPeople event={eventOf({ id: 'second' })} />);
    await waitFor(() => expect(invokedWith('calendar_guest_photos').length).toBe(2));
    first.resolve([{ name: 'Ana Acme', photo: PHOTO }]);
    await Promise.resolve();
    await Promise.resolve();

    expect(document.querySelectorAll('img').length).toBe(0);
  });

  it('does not touch Contacts for a calendar link', async () => {
    stubStoryInvoke({});
    render(<EventPeople event={eventOf({ id: 'sync', source: LINK })} />);

    await screen.findByRole('region', { name: 'People' });
    expect(invokedWith('calendar_contacts_access_state')).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Show photos from Contacts' })).toBeNull();
  });

  it('does not touch Contacts off macOS', async () => {
    onLinux();
    stubStoryInvoke({});
    render(<EventPeople event={eventOf({ id: 'sync' })} />);

    await screen.findByRole('region', { name: 'People' });
    expect(invokedWith('calendar_contacts_access_state')).toEqual([]);
  });
});
