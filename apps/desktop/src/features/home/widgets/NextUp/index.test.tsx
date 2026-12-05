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
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  brandId,
  type CalendarEvent,
  type CalendarList,
  type CalendarSource,
  type CalendarSourceId,
  type WorkspaceId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { HomeFacts } from '../../hooks/useHomeFacts';
import { NextUp } from './index';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });
const MAC: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'src-this-mac' }),
  kind: 'eventkit',
  label: 'This Mac',
  host: null,
  createdAt: 10,
};
const MORNING = new Date(2026, 10, 29, 10, 0);
const TODAY = new Date(2026, 10, 29).getTime();
const MINUTE = 60_000;

type EventParams = {
  readonly id: string;
  readonly startsIn: number;
  readonly patch?: Partial<CalendarEvent>;
};

const eventOf = ({ id, startsIn, patch = {} }: EventParams): CalendarEvent => ({
  id: `src-this-mac:${id}`,
  sourceId: MAC.id,
  calendarId: 'harborline',
  uid: `${id}@harborline`,
  title: id,
  start: MORNING.getTime() + startsIn * MINUTE,
  end: MORNING.getTime() + (startsIn + 30) * MINUTE,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
  ...patch,
});

const REVIEW = eventOf({
  id: 'payments-api review',
  startsIn: 25,
  patch: { callLink: 'https://meet.example/review', isCallLinkTrusted: true },
});

const listed = ({
  items,
}: {
  readonly items: ReadonlyArray<CalendarEvent>;
}): CalendarList<CalendarEvent> => ({
  items,
  failedSources: [],
});

const FACTS: HomeFacts = {
  isLoading: false,
  workspaceId: WS,
  hasSessions: true,
  needsYou: [],
  running: [],
  counts: { needsYou: 2, open: 0, running: 0, review: 0 },
  toFinish: 2,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: MORNING });
  await resetStoryStore();
  await openStorySqlite();
  vi.spyOn(document, 'hasFocus').mockImplementation(() => true);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const connect = async (): Promise<void> => {
  await store.getState().addCalendarSource({ source: MAC });
};

const mount = () => render(<NextUp facts={FACTS} />);

describe('NextUp', () => {
  it('opens Calendar from the empty line', async () => {
    await connect();
    stubStoryInvoke({ calendar_list_events: () => listed({ items: [] }) });
    mount();

    await screen.findByText('No meeting left today.');
    fireEvent.click(screen.getByRole('button', { name: 'Open Calendar' }));

    expect(store.getState().calendarShownDay).toBe(TODAY);
    expect(screen.queryByRole('button', { name: 'Join call' })).toBeNull();
  });

  it('says plainly there is no meeting left today', async () => {
    await connect();
    stubStoryInvoke({ calendar_list_events: () => listed({ items: [] }) });
    mount();

    await screen.findByText('No meeting left today.');
  });

  it('shows the next meeting and when it starts, with no line about sessions', async () => {
    await connect();
    stubStoryInvoke({
      calendar_list_events: () =>
        listed({ items: [eventOf({ id: 'ledger-core sync', startsIn: 120 }), REVIEW] }),
    });
    mount();

    await screen.findByText('payments-api review');
    screen.getByText('in 25m · 10:25');
    expect(screen.queryByText(/need you/)).toBeNull();
    screen.getByRole('button', { name: 'Join call' });
  });

  it('joins the call through the call link and opens the day in Calendar', async () => {
    await connect();
    stubStoryInvoke({
      calendar_list_events: () => listed({ items: [REVIEW] }),
      open_url: () => null,
    });
    mount();

    fireEvent.click(await screen.findByRole('button', { name: 'Join call' }));
    await waitFor(() =>
      expect(storySpies.tauriInvoke).toHaveBeenCalledWith('open_url', {
        url: 'https://meet.example/review',
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open day' }));
    expect(store.getState().calendarShownDay).toBe(TODAY);
  });

  it('hides Join call when the meeting has no link or a link Goodboy does not know', async () => {
    await connect();
    stubStoryInvoke({
      calendar_list_events: () =>
        listed({
          items: [
            eventOf({
              id: 'Acme planning',
              startsIn: 10,
              patch: { callLink: 'https://elsewhere.example/x', isCallLinkTrusted: false },
            }),
          ],
        }),
    });
    mount();

    await screen.findByText('Acme planning');
    expect(screen.queryByRole('button', { name: 'Join call' })).toBeNull();
    screen.getByRole('button', { name: 'Open day' });
  });

  it('skips a cancelled meeting and shows the next one that still happens', async () => {
    await connect();
    stubStoryInvoke({
      calendar_list_events: () =>
        listed({
          items: [
            eventOf({
              id: 'Acme planning',
              startsIn: 10,
              patch: {
                status: 'cancelled',
                callLink: 'https://meet.example/planning',
                isCallLinkTrusted: true,
              },
            }),
            REVIEW,
          ],
        }),
    });
    mount();

    await screen.findByText('payments-api review');
    expect(screen.queryByText('Acme planning')).toBeNull();
  });

  it('shows the failure, keeps nothing stale, and Retry reads again', async () => {
    await connect();
    let isFailing = true;
    stubStoryInvoke({
      calendar_list_events: () => {
        if (isFailing) {
          throw new Error('calendar offline');
        }
        return listed({ items: [REVIEW] });
      },
    });
    mount();

    await screen.findByText("Couldn't load your meetings.");
    isFailing = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('payments-api review');
    expect(screen.queryByText("Couldn't load your meetings.")).toBeNull();
  });

  it('drops a late answer for an older read', async () => {
    await connect();
    const answers: Array<(value: CalendarList<CalendarEvent>) => void> = [];
    stubStoryInvoke({
      calendar_list_events: () =>
        new Promise<CalendarList<CalendarEvent>>((resolve) => {
          answers.push(resolve);
        }),
    });
    mount();
    await waitFor(() => expect(answers).toHaveLength(1));

    act(() => {
      store.setState({ calendarSources: [{ ...MAC }] });
    });
    await waitFor(() => expect(answers).toHaveLength(2));

    await act(async () => {
      answers[1]?.(listed({ items: [REVIEW] }));
    });
    await screen.findByText('payments-api review');
    await act(async () => {
      answers[0]?.(listed({ items: [] }));
    });

    screen.getByText('payments-api review');
    expect(screen.queryByText('No meeting left today.')).toBeNull();
  });
});
