// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { captureLocation } from '../../../../../../store/slices/navigation/captureLocation';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { AUTO_ROOT_ID, IMPLEMENTER_ID } from '../../u24/autoSceneSeed';
import { sessionPlace } from '../../../../../../store/slices/navigation/place';
import { RUN_AGENT_SCENES } from './run-agent';
import { RUN_TRACE_SCENES } from './run-trace';

const SETTLE_MS = 2_000;

const SCENES = { ...RUN_AGENT_SCENES, ...RUN_TRACE_SCENES };

type MountParams = {
  readonly name: keyof typeof SCENES;
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
});

const mount = async ({ name }: MountParams): Promise<HTMLElement> => {
  const Scene = SCENES[name];
  const { container } = render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  expect(screen.queryByText('Something went wrong')).toBeNull();
  return container;
};

const headRow = (): HTMLElement => {
  const row = document.querySelector<HTMLElement>('[data-session-head]');
  if (row === null) {
    throw new Error('no session head');
  }
  return row;
};

const parentLink = (): HTMLElement => {
  const link = [...headRow().querySelectorAll<HTMLElement>('button[data-crumb]')].at(-1);
  if (link === undefined) {
    throw new Error('no parent link');
  }
  return link;
};

const shownStops = (): ReadonlyArray<Element> =>
  [...document.querySelectorAll('button')]
    .filter((button) => button.closest('[inert]') === null)
    .filter((button) => button.textContent?.trim() === 'Stop');

const trail = (): ReadonlyArray<HTMLElement> => [
  ...headRow().querySelectorAll<HTMLElement>('button[data-crumb]'),
];

const agentNow = () => {
  const { place } = captureLocation({ state: useAppStore.getState() });
  return place.at === 'session' ? place.view.agentId : null;
};

type CrumbParams = {
  readonly index: number;
};

const openCrumb = async ({ index }: CrumbParams): Promise<void> => {
  const crumb = trail()[index];
  if (crumb === undefined) {
    throw new Error(`no crumb at ${index}`);
  }
  fireEvent.click(crumb);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
};

describe('the agent pages of a run', () => {
  it('draws a sub agent head as the trail up and opens its parent agent from the nearest crumb', async () => {
    await mount({ name: 'run-page-subagent' });

    const row = headRow();
    expect(document.querySelectorAll('[data-session-crumbs]')).toHaveLength(1);
    expect(row.querySelector('[data-session-crumbs]')).not.toBeNull();
    expect(parentLink().textContent).toMatch(/^Implementer · Post one credit per retry/);
    expect(within(row).getByRole('heading', { level: 1 }).textContent).toMatch(/^Scout/);

    fireEvent.click(parentLink());
    const { place } = captureLocation({ state: useAppStore.getState() });
    expect(place.at === 'session' ? place.view.agentId : null).toBe(IMPLEMENTER_ID);
  });

  it('shows every level of a three deep chain, and each crumb opens its own page', async () => {
    await mount({ name: 'run-page-subagent' });
    const start = captureLocation({ state: useAppStore.getState() }).place;
    if (start.at !== 'session') {
      throw new Error('the scene opens on a session page');
    }

    expect(trail().map((crumb) => crumb.textContent)).toHaveLength(2);
    expect(within(headRow()).getByRole('heading', { level: 1 }).textContent).toMatch(/^Scout/);

    await openCrumb({ index: 1 });
    expect(agentNow()).toBe(IMPLEMENTER_ID);
    expect(trail()).toHaveLength(1);

    await openCrumb({ index: 0 });
    expect(agentNow()).toBe(AUTO_ROOT_ID);

    fireEvent.click(within(headRow()).getByTestId('overview-title'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
    });
    expect(captureLocation({ state: useAppStore.getState() }).place).toEqual(
      sessionPlace({ sessionId: start.sessionId }),
    );
  });

  it('names the run with one label in the agent head and the Lead head row', async () => {
    await mount({ name: 'run-page-agent' });
    const runLink = parentLink().textContent;
    cleanup();

    await mount({ name: 'run-page-trace' });

    expect(runLink).toMatch(/^Why does the ledger retry post a second credit/);
    expect(document.querySelector('[data-session-head-page] h1')?.textContent).toBe(runLink);
  });

  it('says the state of an agent in the head dot, and Needs you on a chat line', async () => {
    await mount({ name: 'run-page-agent' });

    within(headRow()).getByRole('img', { name: 'Running' });
    expect(headRow().querySelector('[data-glance]')).toBeNull();
    const lines = [...document.querySelectorAll('li[data-delegation]')];
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.map((line) => line.textContent).join(' ')).toContain('Needs you');
    cleanup();

    await mount({ name: 'run-page-subagent' });
    within(headRow()).getByRole('img', { name: 'Done' });
  });

  it.each(['run-page-agent', 'run-page-subagent', 'run-page-trace'] as const)(
    'opens the Overview from the session name on %s, with one page head',
    async (name) => {
      await mount({ name });
      const start = captureLocation({ state: useAppStore.getState() }).place;
      if (start.at !== 'session') {
        throw new Error('the scene opens on a session page');
      }

      expect(document.querySelectorAll('[data-session-head]')).toHaveLength(1);
      expect(headRow().getAttribute('data-head-nav')).toBe('crumbs');
      fireEvent.click(within(headRow()).getByTestId('overview-title'));

      expect(captureLocation({ state: useAppStore.getState() }).place).toEqual(
        sessionPlace({ sessionId: start.sessionId }),
      );
    },
  );

  it.each(['run-page-agent', 'run-page-subagent', 'run-page-trace'] as const)(
    'goes back to the Overview from the name crumb on %s',
    async (name) => {
      await mount({ name });
      const start = captureLocation({ state: useAppStore.getState() }).place;
      if (start.at !== 'session') {
        throw new Error('the scene opens on a session page');
      }
      const back = headRow().querySelector(
        '[data-session-crumbs] li:first-child [data-session-back]',
      );
      if (!(back instanceof HTMLElement)) {
        throw new Error('no name crumb');
      }

      fireEvent.click(back);

      expect(captureLocation({ state: useAppStore.getState() }).place).toEqual(
        sessionPlace({ sessionId: start.sessionId }),
      );
    },
  );

  it('lists a child as a tinted glyph, its task and its state, with the role only in the label', async () => {
    await mount({ name: 'run-page-agent' });

    const lines = [...document.querySelectorAll('li[data-delegation]')];
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      const role = (line.getAttribute('aria-label') ?? '').split(',')[0] ?? '';
      expect(role).not.toBe('');
      expect(line.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(role);
      expect(line.querySelector('[data-node-state]')).toBeNull();
      expect(line.textContent).not.toContain(role);
    }
  });

  it('shows one Stop on a running agent page, in the dock', async () => {
    await mount({ name: 'run-page-agent' });

    const stops = shownStops();
    expect(stops).toHaveLength(1);
    expect(stops[0]?.closest('[data-dock-live]')).not.toBeNull();
  });

  it('shows the model Auto chose for the agent in its composer', async () => {
    await mount({ name: 'run-page-agent' });

    const routing = screen.getByRole('button', { name: /^Model routing: / });
    expect(routing.getAttribute('aria-label')).toContain('Sonnet 5.5');
    expect(routing.textContent).not.toContain('pinned');
  });
});
