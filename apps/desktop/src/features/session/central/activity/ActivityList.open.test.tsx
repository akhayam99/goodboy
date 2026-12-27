// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AUTO_SESSION } from '../../../../app/components/MockScene/scenes/u24/autoSceneSeed';
import {
  RUN_AGENTS_DATA,
  type RunAskSpec,
  type RunSpec,
} from '../../../../app/components/MockScene/scenes/surfaces/run-agents/runAgentsData';
import { runAgentsPropsOf } from '../../../../app/components/MockScene/scenes/surfaces/run-agents/runAgentsPropsOf';
import { RunPageScene } from '../../../../app/components/MockScene/scenes/surfaces/run-page/RunPageScene';
import { ToastProvider } from '../../../../shared/components/Toast';
import { agentHasUnread } from '../../../../store/slices/agents/agentHasUnread';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../test/sceneInvoke';

let useAppStore: StoryStore;

const PAGE_LOAD_MS = 20_000;

const PLACE = sessionPlace({ sessionId: AUTO_SESSION.id, lens: 'activity' });

const OVERVIEW = sessionPlace({ sessionId: AUTO_SESSION.id });

const FIRST = 'Find where the export loses a credit';

const LAST = 'Now check the fix';

const between: ReadonlyArray<RunAskSpec> = Array.from({ length: 55 }, (_, index) => ({
  text: `Question ${index}`,
  at: `10:${String(index).padStart(2, '0')}`,
  answer: `Answer ${index}.`,
  agents: [],
}));

type SpecParams = {
  readonly middle?: ReadonlyArray<RunAskSpec>;
};

type MountParams = SpecParams & {
  readonly place?: typeof PLACE;
};

const specOf = ({ middle = [] }: SpecParams): RunSpec => ({
  ...RUN_AGENTS_DATA.small,
  isLive: false,
  startedAt: '09:00',
  steps: [],
  request: null,
  question: null,
  asks: [
    {
      text: FIRST,
      at: '09:00',
      answer: 'The export skips the last credit.',
      agents: [
        { number: '1', role: 'scout', task: 'Read the export', said: 'It skips one.', minutes: 3 },
      ],
    },
    ...middle,
    {
      text: LAST,
      at: '12:00',
      answer: 'The fix holds.',
      agents: [
        { number: '1.1', role: 'tester', task: 'Run the export', said: 'All there.', minutes: 2 },
      ],
    },
  ],
});

type NameParams = {
  readonly name: string;
};

const headOf = ({ name }: NameParams): HTMLElement =>
  screen.getByRole('button', { name: new RegExp(`${name}`) });

const isOpenOf = ({ name }: NameParams): boolean =>
  headOf({ name }).getAttribute('aria-expanded') === 'true';

const mount = async ({ place = PLACE, ...spec }: MountParams = {}): Promise<void> => {
  const props = runAgentsPropsOf({ run: specOf(spec) });
  render(
    <ToastProvider>
      <RunPageScene state="done" theme="dark" place={place} {...props} />
    </ToastProvider>,
  );
  await screen.findByRole('button', { name: new RegExp(LAST) }, { timeout: PAGE_LOAD_MS });
};

const search = ({ name }: NameParams): void => {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search entries' }), {
    target: { value: name },
  });
};

const forgetWhatWasSeen = (): void => {
  act(() =>
    useAppStore.setState((state) => ({
      sessionPhaseRuns: {
        ...state.sessionPhaseRuns,
        [AUTO_SESSION.id]: (state.sessionPhaseRuns[AUTO_SESSION.id] ?? []).map((agent) => ({
          ...agent,
          lastViewedAt: null,
        })),
      },
    })),
  );
};

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

describe('what is open in the Activity', () => {
  it(
    'opens an entry closed by hand when a search finds it, and closes it again after',
    async () => {
      await mount();
      fireEvent.click(headOf({ name: FIRST }));
      fireEvent.click(headOf({ name: FIRST }));
      expect(isOpenOf({ name: FIRST })).toBe(false);

      search({ name: 'Read the export' });
      await waitFor(() => expect(isOpenOf({ name: FIRST })).toBe(true));

      fireEvent.click(headOf({ name: FIRST }));
      expect(isOpenOf({ name: FIRST })).toBe(false);
      fireEvent.click(headOf({ name: FIRST }));
      expect(isOpenOf({ name: FIRST })).toBe(true);

      search({ name: '' });
      await waitFor(() => expect(isOpenOf({ name: FIRST })).toBe(false));
    },
    STORE_IMPORT_TIMEOUT_MS,
  );

  it(
    'closes an opened agent with Escape, which goes no further',
    async () => {
      await mount();
      fireEvent.click(headOf({ name: LAST }));
      fireEvent.click(headOf({ name: 'Run the export' }));
      expect(isOpenOf({ name: 'Run the export' })).toBe(true);

      fireEvent.keyDown(headOf({ name: 'Run the export' }), { key: 'Escape' });
      expect(isOpenOf({ name: 'Run the export' })).toBe(false);
      expect(isOpenOf({ name: LAST })).toBe(true);
      screen.getByRole('searchbox', { name: 'Search entries' });
    },
    STORE_IMPORT_TIMEOUT_MS,
  );

  it.each([
    { place: 'on this page', middle: [] },
    { place: 'on a further page', middle: between },
  ])(
    'shows an agent of an older closed request $place',
    async ({ middle }) => {
      await mount({ middle });
      fireEvent.click(headOf({ name: LAST }));
      fireEvent.click(headOf({ name: 'Run the export' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Show Scout 1' }));

      await waitFor(() => expect(isOpenOf({ name: 'Read the export' })).toBe(true));
      expect(isOpenOf({ name: FIRST })).toBe(true);
      await waitFor(() => expect(document.activeElement).toBe(headOf({ name: 'Read the export' })));
    },
    STORE_IMPORT_TIMEOUT_MS,
  );

  it(
    'shows an agent that the search hides, and clears the search for it',
    async () => {
      await mount();
      search({ name: LAST });
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: new RegExp(FIRST) })).toBeNull(),
      );
      fireEvent.click(headOf({ name: 'Run the export' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Show Scout 1' }));

      await waitFor(() => expect(isOpenOf({ name: 'Read the export' })).toBe(true));
    },
    STORE_IMPORT_TIMEOUT_MS,
  );

  it(
    'marks as read only the entries on screen when a search is on',
    async () => {
      await mount({ middle: between });
      forgetWhatWasSeen();
      storySpies.tauriInvoke.mockImplementation((command, args) =>
        command === 'db_execute'
          ? Promise.resolve({ rowsAffected: 1 })
          : sceneInvoke({ command: String(command), args }),
      );
      search({ name: 'done' });
      fireEvent.click(await screen.findByRole('button', { name: 'Mark as read' }));

      const unreadTasks = () =>
        (useAppStore.getState().sessionPhaseRuns[AUTO_SESSION.id] ?? [])
          .filter((agent) => agentHasUnread(agent, false))
          .map(({ id }) => id);
      await waitFor(() => expect(unreadTasks()).not.toContain('mock-work-1.1'));
      expect(unreadTasks()).toContain('mock-work-1');
    },
    STORE_IMPORT_TIMEOUT_MS,
  );

  it(
    'puts the dot of something new on the Overview too',
    async () => {
      await mount({ place: OVERVIEW });
      expect(screen.queryByRole('img', { name: 'Unread' })).toBeNull();
      forgetWhatWasSeen();

      await waitFor(() => expect(screen.getAllByRole('img', { name: 'Unread' })).toHaveLength(2));
    },
    STORE_IMPORT_TIMEOUT_MS,
  );
});
