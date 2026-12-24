// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { UndoToastBridge } from '../../../../UndoToastBridge';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../../registry';
import { YourListStudio } from '../../../../../../features/capture/components/YourListStudio';
import { WORKSPACE_ID } from '../../BoardScene';
import { PageSheet } from '../../PageSheet';
import { useCallChipRecorderStore } from '../../../../../../features/calendar/chip/callChipRecorderStore';
import { CALENDAR_PLACE_SCENES } from './place';

const WAIT = { timeout: 5_000 };

const THURSDAY_MORNING = new Date(2026, 10, 26, 10, 18);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: THURSDAY_MORNING });
  await resetStoryStore();
  useCallChipRecorderStore.setState({ snapshot: null, receivedAt: 0, model: null });
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.spyOn(document, 'hasFocus').mockImplementation(() => true);
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type SceneId = keyof typeof CALENDAR_PLACE_SCENES;

type MountParams = {
  readonly id: SceneId;
};

const mount = ({ id }: MountParams): void => {
  const Scene = CALENDAR_PLACE_SCENES[id];
  render(
    <ToastProvider>
      <UndoToastBridge />
      <Scene />
    </ToastProvider>,
  );
};

const mountYourList = async (): Promise<void> => {
  mount({ id: 'calendar-day' });
  await screen.findByRole('button', { name: /Your list/ }, WAIT);
  cleanup();
  render(
    <ToastProvider>
      <UndoToastBridge />
      <PageSheet>
        <YourListStudio workspaceId={WORKSPACE_ID} onClose={() => undefined} />
      </PageSheet>
    </ToastProvider>,
  );
};

type GridParams = {
  readonly name: 'Week' | 'Day';
};

const grid = async ({ name }: GridParams): Promise<HTMLElement> =>
  screen.findByRole('group', { name }, WAIT);

type BlockParams = {
  readonly name: RegExp;
  readonly view: 'Week' | 'Day';
};

const block = async ({ name, view }: BlockParams): Promise<HTMLElement> =>
  within(await grid({ name: view })).findByRole('button', { name }, WAIT);

const MERGE = 'Mark done: Merge payments-api #412';
const DONE = 'Done: Merge payments-api #412';

type ArgsParams = {
  readonly args: unknown;
};

const recordOf = ({ args }: ArgsParams): Record<string, unknown> =>
  typeof args === 'object' && args !== null ? Object.fromEntries(Object.entries(args)) : {};

const sqlOf = ({ args }: ArgsParams): string => {
  const sql = recordOf({ args })['sql'];
  return typeof sql === 'string' ? sql.replace(/\s+/g, ' ') : '';
};

const paramsOf = ({ args }: ArgsParams): ReadonlyArray<unknown> => {
  const params = recordOf({ args })['params'];
  return Array.isArray(params) ? params : [];
};

type CheckParams = {
  readonly name: string;
};

const isChecked = ({ name }: CheckParams): boolean => {
  const box = screen.getByRole('checkbox', { name });
  return box instanceof HTMLInputElement && box.checked;
};

describe('the Calendar place scenes', () => {
  it('registers every scene for the capture', () => {
    expect(Object.keys(CALENDAR_PLACE_SCENES).sort()).toEqual([
      'calendar-busy',
      'calendar-day',
      'calendar-empty',
      'calendar-live',
      'calendar-meeting-failed',
      'calendar-meeting-notes',
      'calendar-meeting-report',
      'calendar-meeting-transcript',
      'calendar-meeting-transcript-line',
      'calendar-notes-list',
      'calendar-notes-meetings',
      'calendar-open',
      'calendar-open-1280-dock',
      'calendar-open-late',
      'calendar-quiet',
      'calendar-week',
      'calendar-week-1280',
      'calendar-week-1280-dock',
      'calendar-week-1440',
      'calendar-week-1440-dock',
      'calendar-week-1728',
      'calendar-week-1728-dock',
    ]);
    expect(MOCK_SCENES['calendar-day']).toBe(CALENDAR_PLACE_SCENES['calendar-day']);
  });

  it('calendar-meeting-report shows the drawer on its Report tab with the report first', async () => {
    mount({ id: 'calendar-meeting-report' });

    const drawer = await screen.findByRole(
      'region',
      { name: /^Northwind sync: payments-api rollout/ },
      WAIT,
    );
    expect(within(drawer).getByRole('tab', { name: 'Report' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    await within(drawer).findByRole('button', { name: 'Copy report' }, WAIT);
    within(drawer).getByRole('button', { name: 'Write again' });
    within(drawer).getByRole('button', { name: 'Open the meeting page' });
    await grid({ name: 'Week' });
  });

  it('calendar-meeting-notes opens the Notes tab with its count', async () => {
    mount({ id: 'calendar-meeting-notes' });

    const drawer = await screen.findByRole(
      'region',
      { name: /^Northwind sync: payments-api rollout/ },
      WAIT,
    );
    await waitFor(
      () =>
        expect(
          within(drawer)
            .getByRole('tab', { name: /^Notes/ })
            .getAttribute('aria-selected'),
        ).toBe('true'),
      WAIT,
    );
    await within(drawer).findByText('Dov wants the migration merged before the cutover.', {}, WAIT);
  });

  it('calendar-meeting-transcript opens the Transcript tab with the find field', async () => {
    mount({ id: 'calendar-meeting-transcript' });

    const drawer = await screen.findByRole(
      'region',
      { name: /^Northwind sync: payments-api rollout/ },
      WAIT,
    );
    await within(drawer).findByRole('searchbox', { name: 'Find in the transcript' }, WAIT);
  });

  it('calendar-meeting-transcript-line points at one line, so its Remove line button shows', async () => {
    mount({ id: 'calendar-meeting-transcript-line' });

    const drawer = await screen.findByRole(
      'region',
      { name: /^Northwind sync: payments-api rollout/ },
      WAIT,
    );
    const [first] = await within(drawer).findAllByRole('button', { name: 'Remove line' }, WAIT);
    await waitFor(() => expect(document.activeElement).toBe(first), WAIT);
  });

  it('calendar-meeting-failed shows the reason under the card and keeps the report', async () => {
    mount({ id: 'calendar-meeting-failed' });

    const drawer = await screen.findByRole(
      'region',
      { name: /^Northwind sync: payments-api rollout/ },
      WAIT,
    );
    await within(drawer).findByText(/That agent isn't connected/, {}, WAIT);
    within(drawer).getByRole('button', { name: 'Retry report' });
    within(drawer).getByText('Your earlier report is kept.');
  });

  it('calendar-notes-list shows Your list in the Notes drawer with the head count', async () => {
    mount({ id: 'calendar-notes-list' });

    const drawer = await screen.findByRole('region', { name: 'Your list' }, WAIT);
    expect(
      within(drawer)
        .getByRole('tab', { name: /Your list/ })
        .getAttribute('aria-selected'),
    ).toBe('true');
    await within(drawer).findByRole('checkbox', { name: MERGE }, WAIT);
    const head = await screen.findByRole('button', { name: /^Your list/ }, WAIT);
    expect(drawer.querySelector('[data-notes-count]')?.textContent ?? null).toBe(
      head.querySelector('[data-notes-count]')?.textContent ?? null,
    );
  });

  it('calendar-notes-meetings lists the meetings in the Notes drawer', async () => {
    mount({ id: 'calendar-notes-meetings' });

    const drawer = await screen.findByRole('region', { name: 'Meetings' }, WAIT);
    await within(drawer).findByRole(
      'button',
      { name: /^Northwind sync: payments-api rollout/ },
      WAIT,
    );
  });

  it.each([['calendar-day'], ['calendar-week'], ['calendar-week-1280-dock']] as const)(
    '%s mounts in the app frame, with the shell rail beside the page',
    async (id) => {
      mount({ id });

      await grid({ name: id === 'calendar-day' ? 'Day' : 'Week' });
      expect(document.querySelector('[data-app-backdrop]')).not.toBeNull();
      expect(document.querySelector('[data-studio-host]')).not.toBeNull();
    },
  );

  it('calendar-day draws the one row head and the day on an hour axis', async () => {
    mount({ id: 'calendar-day' });

    await screen.findByRole('heading', { name: 'Calendar' }, WAIT);
    expect(screen.queryByText('Experimental')).toBeNull();
    expect(screen.queryByText(/calls · .* focus/)).toBeNull();
    const day = await grid({ name: 'Day' });
    within(day).getByText('07:00');
    await within(day).findByRole('button', { name: /ledger-core standup/ }, WAIT);
    within(day).getByRole('button', { name: /Busy/ });
    expect(within(day).queryByText('Dentist')).toBeNull();
  });

  it('opens the drawer with Join call, Copy link, Needs you before the call and People', async () => {
    mount({ id: 'calendar-day' });

    fireEvent.click(await block({ name: /Northwind sync/, view: 'Day' }));

    const card = await screen.findByRole('region', { name: /^Northwind sync/ }, WAIT);
    within(card).getByRole('button', { name: 'Join call' });
    within(card).getByRole('button', { name: 'Copy link' });
    within(card).getByRole('region', { name: 'Needs you before the call' });
    const people = within(card).getByRole('region', { name: 'People' });
    within(people).getByText('Mara Ilic');
    within(people).getByText('Dov Arent');

    fireEvent.click(within(card).getByRole('button', { name: 'Join call' }));
    await waitFor(
      () =>
        expect(storySpies.tauriInvoke).toHaveBeenCalledWith('open_url', {
          url: 'https://meet.google.com/xyz-abcd-efg',
        }),
      WAIT,
    );
  });

  it('calendar-live offers Start transcribing next to Join call in the Now bar without any detection', async () => {
    mount({ id: 'calendar-live' });

    const bar = await screen.findByRole('group', { name: 'Now and next' }, WAIT);
    within(bar).getByText('ledger-core standup');
    within(bar).getByRole('button', { name: /^Join ledger-core standup/ });
    within(bar).getByRole('button', { name: 'Start transcribing' });
  });

  it('calendar-live offers Start transcribing in the event panel and starts through the recorder', async () => {
    let stored: Record<string, unknown> | null = null;
    storySpies.tauriInvoke.mockImplementation((command, args) => {
      if (command === 'transcribe_model_status') {
        return Promise.resolve({
          revision: 1,
          state: 'ready',
          model: 'large-v3-turbo',
          sizeBytes: 1,
          doneBytes: 1,
          failure: null,
          message: null,
        });
      }
      if (command === 'meeting_recorder_start') {
        return Promise.resolve(null);
      }
      const sql = sqlOf({ args });
      if (command === 'db_execute' && sql.startsWith('INSERT INTO meetings')) {
        const [
          id,
          sourceId,
          eventUid,
          occurrenceDate,
          title,
          startAt,
          endAt,
          createdAt,
          updatedAt,
        ] = paramsOf({ args });
        stored = {
          id,
          source_id: sourceId,
          event_uid: eventUid,
          occurrence_date: occurrenceDate,
          title_snapshot: title,
          start_at: startAt,
          end_at: endAt,
          created_at: createdAt,
          updated_at: updatedAt,
        };
        return Promise.resolve({ rowsAffected: 1 });
      }
      if (command === 'db_select' && sql.includes('FROM meetings') && stored !== null) {
        return Promise.resolve([stored]);
      }
      return sceneInvoke({ command: String(command), args });
    });
    mount({ id: 'calendar-live' });

    fireEvent.click(await block({ name: /ledger-core standup/, view: 'Day' }));

    const card = await screen.findByRole('region', { name: 'ledger-core standup' }, WAIT);
    within(card).getByRole('button', { name: 'Join call' });
    fireEvent.click(within(card).getByRole('button', { name: 'Start transcribing' }));
    await waitFor(
      () =>
        expect(storySpies.tauriInvoke).toHaveBeenCalledWith(
          'meeting_recorder_start',
          expect.objectContaining({ hasConsent: false }),
        ),
      WAIT,
    );
    const meetingKey = String(stored?.['id']);
    act(() => {
      useCallChipRecorderStore.setState({
        snapshot: {
          state: 'recording',
          revision: 4,
          meetingKey,
          elapsedMs: 61_000,
          mic: 'capturing',
          system: 'capturing',
          failure: null,
          notice: null,
          engine: 'ready',
          segmentCount: 2,
          hasHeardCall: true,
          isCaptureAvailable: true,
          pauseCause: null,
          leaveEndAt: null,
          leftAt: null,
          rejoinUntil: null,
          keepGoingUntil: null,
        },
        receivedAt: Date.now(),
      });
    });
    const live = await screen.findByRole('region', { name: 'ledger-core standup' }, WAIT);
    const running = await within(live).findByRole('status', {}, WAIT);
    expect(running.textContent).toContain('Transcribing');
    within(live).getByRole('button', { name: 'Stop' });
    expect(within(live).queryByRole('button', { name: 'Start transcribing' })).toBeNull();
    const bar = screen.getByRole('group', { name: 'Now and next' });
    within(bar).getByRole('button', { name: 'Stop' });
  });

  it('offers no Start transcribing for a meeting that has not started', async () => {
    mount({ id: 'calendar-day' });

    fireEvent.click(await block({ name: /Northwind sync/, view: 'Day' }));

    const card = await screen.findByRole('region', { name: /^Northwind sync/ }, WAIT);
    expect(within(card).queryByRole('button', { name: 'Start transcribing' })).toBeNull();
  });

  it('keeps an ended call without Join call', async () => {
    mount({ id: 'calendar-day' });

    fireEvent.click(await block({ name: /ledger-core standup/, view: 'Day' }));

    const card = await screen.findByRole('region', { name: 'ledger-core standup' }, WAIT);
    expect(within(card).queryByRole('button', { name: 'Join call' })).toBeNull();
  });

  it('calendar-busy never shows the title of a busy only calendar', async () => {
    mount({ id: 'calendar-busy' });

    const week = await grid({ name: 'Week' });
    await within(week).findAllByRole('button', { name: /Busy/ }, WAIT);
    expect(within(week).queryByText(/Northwind/)).toBeNull();

    const [first] = within(week).getAllByRole('button', { name: /Busy/ });
    if (first === undefined) {
      throw new Error('no busy block');
    }
    fireEvent.click(first);
    const card = await screen.findByRole('region', { name: 'Busy' }, WAIT);
    within(card).getByText(/The title stays unread/);
    expect(within(card).queryByRole('button', { name: 'Join call' })).toBeNull();
  });

  it('says what a focus block means', async () => {
    mount({ id: 'calendar-day' });

    fireEvent.click(await block({ name: /Focus/, view: 'Day' }));

    const card = await screen.findByRole('region', { name: /Focus/ }, WAIT);
    within(card).getByText('Agents keep working.');
  });

  it('calendar-empty connects a calendar on its own page and never opens Connections', async () => {
    mount({ id: 'calendar-empty' });

    await screen.findByRole('heading', { name: 'Connect a calendar' }, WAIT);
    fireEvent.click(screen.getByRole('button', { name: 'Add a link' }));

    await screen.findByRole('form', { name: 'Add a link' }, WAIT);
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendar' });
  });

  it('calendar-quiet draws the empty week with no block', async () => {
    mount({ id: 'calendar-quiet' });

    const week = await grid({ name: 'Week' });
    expect(week.querySelector('[data-week-block]')).toBeNull();
  });

  it('calendar-week draws the week on an hour axis with an all-day strip and the overlaps folded', async () => {
    mount({ id: 'calendar-week' });

    const week = await grid({ name: 'Week' });
    within(week).getByText('08:00');
    await within(week).findByRole('button', { name: 'All day Cascadia offsite' }, WAIT);
    await within(week).findAllByRole('button', { name: /\d+ more at this time/ }, WAIT);
    expect(
      within(week).queryByRole('button', { name: /payments-api migration review/ }),
    ).not.toBeNull();
    expect(screen.queryByText('Your time: meetings, notes and your own list.')).toBeNull();
  });

  it('never draws a block that shows a time without its title', async () => {
    mount({ id: 'calendar-week' });

    const week = await grid({ name: 'Week' });
    await within(week).findAllByRole('button', { name: /\d+ more at this time/ }, WAIT);
    const blocks = [...week.querySelectorAll('[data-week-block]')];
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      const withoutTimes = (block.textContent ?? '').replace(/\d{2}:\d{2}/g, '').trim();
      expect(withoutTimes.length).toBeGreaterThan(2);
    }
  });

  it('lists every meeting of the pile in a popover, and opens one of them', async () => {
    mount({ id: 'calendar-week' });

    const week = await grid({ name: 'Week' });
    const [chip] = await within(week).findAllByRole(
      'button',
      { name: /\d+ more at this time/ },
      WAIT,
    );
    fireEvent.click(chip ?? week);

    const list = await screen.findByRole('dialog', { name: /\d+ more at this time/ }, WAIT);
    fireEvent.click(within(list).getAllByRole('button', { name: /^\d{2}:\d{2} / })[0] ?? list);

    await waitFor(() => expect(useAppStore.getState().drawer?.kind).toBe('calendar-event'), WAIT);
    expect(screen.queryByRole('dialog', { name: /\d+ more at this time/ })).toBeNull();
  });

  it.each([
    ['calendar-week-1280'],
    ['calendar-week-1280-dock'],
    ['calendar-week-1440'],
    ['calendar-week-1440-dock'],
    ['calendar-week-1728'],
    ['calendar-week-1728-dock'],
  ] as const)('%s draws the week', async (id) => {
    mount({ id });

    await grid({ name: 'Week' });
  });

  it('calendar-open opens the drawer of the Northwind sync', async () => {
    mount({ id: 'calendar-open' });

    await screen.findByRole('region', { name: /^Northwind sync/ }, WAIT);
  });

  it('calendar-open-late opens the drawer of an evening meeting', async () => {
    mount({ id: 'calendar-open-late' });

    const card = await screen.findByRole('region', { name: 'Cascadia launch call' }, WAIT);
    within(card).getByText('Cascadia launch call');
  });

  it('has no reminders section, and Your list opens from the head', async () => {
    mount({ id: 'calendar-day' });

    const entry = await screen.findByRole('button', { name: /Your list/ }, WAIT);
    expect(screen.queryByRole('textbox', { name: 'Add a reminder' })).toBeNull();
    fireEvent.click(entry);
    fireEvent.click(await screen.findByRole('button', { name: 'Open Your list' }, WAIT));

    expect(useAppStore.getState().appStudio).toEqual({ kind: 'yourList' });
  });

  it('marks a line done on Your list with no toast and brings it back with the keyboard undo', async () => {
    await mountYourList();

    const box = await screen.findByRole('checkbox', { name: MERGE }, WAIT);
    fireEvent.click(box);

    await waitFor(() => expect(isChecked({ name: DONE })).toBe(true), WAIT);
    expect(screen.queryByRole('button', { name: /Undo/ })).toBeNull();
    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });

    await waitFor(() => expect(isChecked({ name: MERGE })).toBe(false), WAIT);
  });
});
