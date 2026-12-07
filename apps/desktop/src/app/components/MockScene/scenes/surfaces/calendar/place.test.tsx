// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

  it.each([['calendar-day'], ['calendar-week'], ['calendar-week-1280-dock']] as const)(
    '%s mounts in the app frame, with the shell rail beside the page',
    async (id) => {
      mount({ id });

      await grid({ name: id === 'calendar-day' ? 'Day' : 'Week' });
      expect(document.querySelector('[data-app-backdrop]')).not.toBeNull();
      expect(document.querySelector('[data-studio-host]')).not.toBeNull();
    },
  );

  it('calendar-day draws the head, the facts and the day on an hour axis', async () => {
    mount({ id: 'calendar-day' });

    await screen.findByRole('heading', { name: 'Calendar' }, WAIT);
    expect(screen.queryByText('Experimental')).toBeNull();
    await screen.findByText(/3 calls · 1h 30m focus/, {}, WAIT);
    const day = await grid({ name: 'Day' });
    within(day).getByText('07:00');
    await within(day).findByRole('button', { name: /ledger-core standup/ }, WAIT);
    within(day).getByRole('button', { name: /Busy/ });
    expect(within(day).queryByText('Dentist')).toBeNull();
  });

  it('opens a card with Join call, Copy link, Before this call and People', async () => {
    mount({ id: 'calendar-day' });

    fireEvent.click(await block({ name: /Northwind sync/, view: 'Day' }));

    const card = await screen.findByRole('dialog', { name: 'Event' }, WAIT);
    within(card).getByRole('button', { name: 'Join call' });
    within(card).getByRole('button', { name: 'Copy link' });
    within(card).getByRole('region', { name: 'Before this call' });
    const people = within(card).getByRole('region', { name: 'People' });
    within(people).getByText('Mara Ilic');
    within(people).getByText('Dov Arent');
    within(card).getByText(/meet\.google\.com/);

    fireEvent.click(within(card).getByRole('button', { name: 'Join call' }));
    await waitFor(
      () =>
        expect(storySpies.tauriInvoke).toHaveBeenCalledWith('open_url', {
          url: 'https://meet.google.com/xyz-abcd-efg',
        }),
      WAIT,
    );
  });

  it('keeps an ended call without Join call', async () => {
    mount({ id: 'calendar-day' });

    fireEvent.click(await block({ name: /ledger-core standup/, view: 'Day' }));

    const card = await screen.findByRole('dialog', { name: 'Event' }, WAIT);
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
    const card = await screen.findByRole('dialog', { name: 'Event' }, WAIT);
    within(card).getByText(/The title is never read/);
    expect(within(card).queryByRole('button', { name: 'Join call' })).toBeNull();
  });

  it('says what a focus block means', async () => {
    mount({ id: 'calendar-day' });

    fireEvent.click(await block({ name: /Focus/, view: 'Day' }));

    const card = await screen.findByRole('dialog', { name: 'Event' }, WAIT);
    within(card).getByText('Agents keep working through this focus block.');
  });

  it('calendar-empty connects a calendar on its own page and never opens Connections', async () => {
    mount({ id: 'calendar-empty' });

    await screen.findByRole('heading', { name: 'Connect a calendar' }, WAIT);
    fireEvent.click(screen.getByRole('button', { name: 'Add a calendar link' }));

    await screen.findByRole('form', { name: 'Add a calendar link' }, WAIT);
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendar' });
  });

  it('calendar-quiet says nothing this week in one line', async () => {
    mount({ id: 'calendar-quiet' });

    await screen.findByText('Nothing on these days', {}, WAIT);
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
    screen.getByText('Your time: meetings, notes and your own list.');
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

  it('lists what the plus chip folds, and opens one of them', async () => {
    mount({ id: 'calendar-week' });

    const week = await grid({ name: 'Week' });
    const [chip] = await within(week).findAllByRole(
      'button',
      { name: /\d+ more at this time/ },
      WAIT,
    );
    fireEvent.click(chip ?? week);

    const list = await screen.findByRole('dialog', { name: 'More at this time' }, WAIT);
    fireEvent.click(within(list).getAllByRole('button')[0] ?? list);

    await screen.findByRole('dialog', { name: 'Event' }, WAIT);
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

  it('calendar-open opens the card of the Northwind sync', async () => {
    mount({ id: 'calendar-open' });

    await screen.findByRole('dialog', { name: 'Event' }, WAIT);
  });

  it('calendar-open-late opens the card of an evening meeting', async () => {
    mount({ id: 'calendar-open-late' });

    const card = await screen.findByRole('dialog', { name: 'Event' }, WAIT);
    within(card).getByText('Cascadia launch call');
  });

  it('has no reminders section, and Your list opens from the head', async () => {
    mount({ id: 'calendar-day' });

    const entry = await screen.findByRole('button', { name: /Your list/ }, WAIT);
    expect(screen.queryByRole('textbox', { name: 'Add a reminder' })).toBeNull();
    fireEvent.click(entry);

    expect(useAppStore.getState().appStudio).toEqual({ kind: 'yourList' });
  });

  it('marks a line done on Your list and brings it back from the undo toast', async () => {
    await mountYourList();

    const box = await screen.findByRole('checkbox', { name: MERGE }, WAIT);
    fireEvent.click(box);

    await waitFor(() => expect(isChecked({ name: DONE })).toBe(true), WAIT);
    const undo = await screen.findByRole('button', { name: /Undo/ }, WAIT);
    fireEvent.click(undo);

    await waitFor(() => expect(isChecked({ name: MERGE })).toBe(false), WAIT);
  });
});
