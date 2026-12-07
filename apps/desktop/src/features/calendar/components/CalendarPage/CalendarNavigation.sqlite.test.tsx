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

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { getWorkspaceValue, insertWorkspace } from '@goodboy/db';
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
  storySqlite,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { pressShortcut } from '../../../../__tests__/helpers/pressKey';
import { dayStartOf } from '../../dayStartOf';
import { calendarRangeOf } from '../../calendarRangeOf';
import { CalendarPage } from './index';

const MAC: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'src-this-mac' }),
  kind: 'eventkit',
  label: 'This Mac',
  host: null,
  createdAt: 10,
};

type EventParams = {
  readonly id: string;
  readonly title: string;
  readonly start: number;
  readonly minutes: number;
};

const eventOf = ({ id, title, start, minutes }: EventParams): CalendarEvent => ({
  id,
  sourceId: MAC.id,
  calendarId: 'harborline',
  uid: id,
  title,
  start,
  end: start + minutes * 60_000,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [
    { name: 'Ada Brennan', status: 'accepted', isOrganizer: true, isYou: false },
    { name: 'teo.marsh@northwind.test', status: 'declined', isOrganizer: false, isYou: false },
    { name: 'Nia Berg', status: 'accepted', isOrganizer: false, isYou: true },
  ],
  status: 'confirmed',
  isBusyOnly: false,
});

const NOW = new Date(2026, 10, 12, 9, 0, 0).getTime();
const TODAY = dayStartOf({ at: NOW });
const THIS_WEEK = calendarRangeOf({ from: TODAY, days: 7 });
const NEXT_WEEK = calendarRangeOf({ from: dayStartOf({ at: TODAY, dayOffset: 7 }), days: 7 });
const EARLIER_WEEK = calendarRangeOf({ from: dayStartOf({ at: TODAY, dayOffset: -7 }), days: 7 });
const HOUR_MS = 3_600_000;

const SYNC = eventOf({
  id: 'sync',
  title: 'Harborline weekly sync',
  start: TODAY + 10 * HOUR_MS,
  minutes: 45,
});

const PLANNING = eventOf({
  id: 'planning',
  title: 'Northwind planning',
  start: NEXT_WEEK.from + 2 * 24 * HOUR_MS + 14 * HOUR_MS,
  minutes: 60,
});

const RETRO = eventOf({
  id: 'retro',
  title: 'Cascadia retro',
  start: EARLIER_WEEK.from + 24 * HOUR_MS + 11 * HOUR_MS,
  minutes: 30,
});

type ListArgs = {
  readonly from: number;
  readonly to: number;
};

const listed: Array<number> = [];
const ranges: Array<ListArgs> = [];

const answerByWeek = (args: ListArgs) => {
  listed.push(args.from);
  ranges.push({ from: args.from, to: args.to });
  if (args.from === THIS_WEEK.from) {
    return { items: [SYNC], failedSources: [] };
  }
  if (args.from === EARLIER_WEEK.from) {
    return { items: [RETRO], failedSources: [] };
  }
  return { items: [PLANNING], failedSources: [] };
};

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const showPage = () => render(<CalendarPage workspaceId={workspaceId} />);

beforeAll(async () => {
  useAppStore = await importStore();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
}, STORE_IMPORT_TIMEOUT_MS);

afterAll(() => {
  vi.useRealTimers();
});

beforeEach(async () => {
  listed.length = 0;
  ranges.length = 0;
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  await useAppStore.getState().addCalendarSource({ source: MAC });
  stubStoryInvoke({ calendar_list_events: answerByWeek });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the range the calendar page opens on', () => {
  it('reads today and the six days after it, and nothing before', async () => {
    showPage();
    await screen.findByText('Harborline weekly sync');

    expect(ranges[0]).toEqual({ from: TODAY, to: dayStartOf({ at: TODAY, dayOffset: 7 }) });
    expect(ranges.every((range) => range.from >= TODAY)).toBe(true);
  });

  it('reads only the days on screen when the day view is chosen', async () => {
    showPage();
    await screen.findByText('Harborline weekly sync');
    ranges.length = 0;

    await act(async () => pressShortcut({ id: 'calendar.day' }));

    await waitFor(() =>
      expect(ranges).toContainEqual({ from: TODAY, to: dayStartOf({ at: TODAY, dayOffset: 1 }) }),
    );
  });

  it('steps one whole span back on purpose, then Today returns', async () => {
    showPage();
    await screen.findByText('Harborline weekly sync');

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));

    expect(await screen.findByText('Cascadia retro')).toBeTruthy();
    expect(useAppStore.getState().calendarShownDay).toBe(EARLIER_WEEK.from);
    expect(ranges).toContainEqual({ from: EARLIER_WEEK.from, to: TODAY });

    fireEvent.click(screen.getByRole('button', { name: 'Today' }));

    expect(await screen.findByText('Harborline weekly sync')).toBeTruthy();
    expect(screen.queryByText('Cascadia retro')).toBeNull();
    expect(useAppStore.getState().calendarShownDay).toBeNull();
  });

  it.each([
    ['Monday', new Date(2026, 10, 9, 9, 0, 0), 'Mon Nov 9 to Sun Nov 15'],
    ['Wednesday', new Date(2026, 10, 11, 9, 0, 0), 'Wed Nov 11 to Tue Nov 17'],
    ['Saturday', new Date(2026, 10, 14, 10, 5, 0), 'Sat Nov 14 to Fri Nov 20'],
    ['Sunday', new Date(2026, 10, 15, 22, 40, 0), 'Sun Nov 15 to Sat Nov 21'],
    ['the last Saturday of a month', new Date(2026, 10, 28, 9, 0, 0), 'Sat Nov 28 to Fri Dec 4'],
  ])('opens on %s with that day first and the six days after', async (_name, opened, label) => {
    vi.setSystemTime(opened);
    const day = dayStartOf({ at: opened.getTime() });
    try {
      showPage();
      await waitFor(() => expect(ranges.length).toBeGreaterThan(0));

      expect(ranges[0]).toEqual({ from: day, to: dayStartOf({ at: day, dayOffset: 7 }) });
      expect(await screen.findByText(label)).toBeTruthy();
    } finally {
      vi.setSystemTime(NOW);
    }
  });

  it('starts a week that holds a daylight saving change at midnight on every day', async () => {
    const opened = new Date(2026, 9, 24, 9, 0, 0);
    vi.setSystemTime(opened);
    try {
      showPage();
      await waitFor(() => expect(ranges.length).toBeGreaterThan(0));

      const range = ranges[0];
      expect(new Date(range?.from ?? 0).getHours()).toBe(0);
      expect(new Date(range?.to ?? 0).getHours()).toBe(0);
      expect(new Date(range?.to ?? 0).getDate()).toBe(31);
    } finally {
      vi.setSystemTime(NOW);
    }
  });
});

describe('moving through time on the calendar page', () => {
  it('moves to the next week, reads it, and comes back to today', async () => {
    showPage();
    expect(await screen.findByText('Harborline weekly sync')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Northwind planning')).toBeTruthy();
    expect(screen.queryByText('Harborline weekly sync')).toBeNull();
    expect(listed).toContain(NEXT_WEEK.from);

    fireEvent.click(screen.getByRole('button', { name: 'Today' }));

    expect(await screen.findByText('Harborline weekly sync')).toBeTruthy();
    expect(useAppStore.getState().calendarShownDay).toBeNull();
  });

  it('moves by the keys and by the Today key', async () => {
    showPage();
    await screen.findByText('Harborline weekly sync');

    await act(async () => pressShortcut({ id: 'calendar.nextKey' }));
    expect(await screen.findByText('Northwind planning')).toBeTruthy();

    await act(async () => pressShortcut({ id: 'calendar.previous' }));
    expect(await screen.findByText('Harborline weekly sync')).toBeTruthy();

    await act(async () => pressShortcut({ id: 'calendar.next' }));
    await screen.findByText('Northwind planning');
    await act(async () => pressShortcut({ id: 'calendar.today' }));
    expect(await screen.findByText('Harborline weekly sync')).toBeTruthy();
  });

  it('says it is reading until the answer for the shown week lands, and drops a late one', async () => {
    const answers = new Map<
      number,
      (list: { items: Array<CalendarEvent>; failedSources: [] }) => void
    >();
    stubStoryInvoke({
      calendar_list_events: (args: ListArgs) =>
        new Promise((resolve) => {
          answers.set(args.from, resolve);
        }),
    });
    showPage();
    await waitFor(() => expect(answers.has(THIS_WEEK.from)).toBe(true));

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(answers.has(NEXT_WEEK.from)).toBe(true));
    answers.get(NEXT_WEEK.from)?.({ items: [PLANNING], failedSources: [] });
    expect(await screen.findByText('Northwind planning')).toBeTruthy();

    await act(async () => {
      answers.get(THIS_WEEK.from)?.({ items: [SYNC], failedSources: [] });
    });

    expect(screen.queryByText('Harborline weekly sync')).toBeNull();
    screen.getByText('Northwind planning');
  });

  it('jumps to a day picked in the month', async () => {
    showPage();
    await screen.findByText('Harborline weekly sync');
    const month = screen.getByRole('region', { name: 'Month' });
    const target = dayStartOf({ at: TODAY, dayOffset: 7 });
    const label = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(target);

    fireEvent.click(within(month).getByRole('gridcell', { name: label }));

    expect(await screen.findByText('Northwind planning')).toBeTruthy();
    expect(useAppStore.getState().calendarShownDay).toBe(target);
  });

  it('keeps the day or week choice per workspace', async () => {
    const otherWorkspaceId = nextWorkspaceId();
    await insertWorkspace({
      db: storySqlite(),
      workspace: buildStoryWorkspace({ id: otherWorkspaceId, slug: 'cascadia', name: 'Cascadia' }),
    });
    showPage();
    await screen.findByText('Harborline weekly sync');

    fireEvent.click(screen.getByRole('tab', { name: 'Day' }));

    await waitFor(() =>
      expect(useAppStore.getState().workspaceValues[workspaceId]?.['calendar.span']).toBe('day'),
    );
    expect(await getWorkspaceValue({ db: storySqlite(), workspaceId, key: 'calendar.span' })).toBe(
      'day',
    );
    expect(
      await getWorkspaceValue({
        db: storySqlite(),
        workspaceId: otherWorkspaceId,
        key: 'calendar.span',
      }),
    ).toBeNull();
    screen.getByRole('group', { name: 'Day' });
    cleanup();
    useAppStore.setState({ workspaceValues: {} });
    render(<CalendarPage workspaceId={workspaceId} />);

    expect(await screen.findByRole('group', { name: 'Day' })).toBeTruthy();
  });

  it('presses D and W to switch the view', async () => {
    showPage();
    await screen.findByText('Harborline weekly sync');

    await act(async () => pressShortcut({ id: 'calendar.day' }));
    expect(await screen.findByRole('group', { name: 'Day' })).toBeTruthy();

    await act(async () => pressShortcut({ id: 'calendar.week' }));
    expect(await screen.findByRole('group', { name: 'Week' })).toBeTruthy();
  });
});

describe('the event card on the calendar page', () => {
  it('opens a card next to the block, keeps the week whole, and closes on Escape', async () => {
    showPage();
    const block = await screen.findByRole('button', { name: /Harborline weekly sync/ });

    fireEvent.click(block);

    const card = await screen.findByRole('dialog', { name: 'Event' });
    within(card).getByText('Harborline weekly sync');
    screen.getByRole('group', { name: 'Week' });
    expect(screen.queryByLabelText('Resize the event panel')).toBeNull();

    fireEvent.keyDown(document.body, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Event' })).toBeNull());
  });

  it('lists each guest with a name, an email when the invite had one, and an initial', async () => {
    showPage();
    fireEvent.click(await screen.findByRole('button', { name: /Harborline weekly sync/ }));

    const card = await screen.findByRole('dialog', { name: 'Event' });
    const people = within(card).getByRole('region', { name: 'People' });
    within(people).getByText('Ada Brennan');
    within(people).getByText('Teo Marsh');
    within(people).getByText('teo.marsh@northwind.test');
  });

  it('closes when the shown week changes', async () => {
    showPage();
    fireEvent.click(await screen.findByRole('button', { name: /Harborline weekly sync/ }));
    await screen.findByRole('dialog', { name: 'Event' });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Event' })).toBeNull());
  });
});
