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

const backButton = (): HTMLElement => {
  const [back, ...others] = headRow().querySelectorAll<HTMLElement>('[data-slot="back"]');
  if (back === undefined || others.length > 0) {
    throw new Error('the head has no single back button');
  }
  return back;
};

const shownStops = (): ReadonlyArray<Element> =>
  [...document.querySelectorAll('button')]
    .filter((button) => button.closest('[inert]') === null)
    .filter((button) => button.getAttribute('aria-label') === 'Stop');

const agentNow = () => {
  const { place } = captureLocation({ state: useAppStore.getState() });
  return place.at === 'session' ? place.view.agentId : null;
};

type BackParams = {
  readonly word: string;
};

const pressBack = async ({ word }: BackParams): Promise<void> => {
  expect(backButton().textContent).toBe(`Back to ${word}`);
  fireEvent.click(backButton());
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
};

describe('the agent pages of a run', () => {
  it('climbs a chain with no page before it, one agent at a time, up to the Overview', async () => {
    await mount({ name: 'run-page-subagent' });
    const start = captureLocation({ state: useAppStore.getState() }).place;
    if (start.at !== 'session') {
      throw new Error('the scene opens on a session page');
    }
    expect(within(headRow()).getByRole('heading', { level: 1 }).textContent).toMatch(/^Scout/);

    await pressBack({ word: 'Implementer 4' });
    expect(agentNow()).toBe(IMPLEMENTER_ID);

    await pressBack({ word: 'Lead' });
    expect(agentNow()).toBe(AUTO_ROOT_ID);

    await pressBack({ word: 'Overview' });
    expect(captureLocation({ state: useAppStore.getState() }).place).toEqual(
      sessionPlace({ sessionId: start.sessionId }),
    );
  });

  it('says the state of an agent under its title, and Needs you on a chat line', async () => {
    await mount({ name: 'run-page-agent' });

    expect(headRow().querySelector('[data-head-state]')?.textContent).toBe('Running');
    expect(headRow().querySelector('[data-glance]')).toBeNull();
    const lines = [...document.querySelectorAll('li[data-delegation]')];
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.map((line) => line.textContent).join(' ')).toContain('Needs you');
    cleanup();

    await mount({ name: 'run-page-subagent' });
    expect(headRow().querySelector('[data-head-state]')?.textContent).toBe('Done');
  });

  it.each(['run-page-agent', 'run-page-subagent', 'run-page-trace'] as const)(
    'draws one page head on %s with the back button left of the title and no session name',
    async (name) => {
      await mount({ name });

      expect(document.querySelectorAll('[data-session-head]')).toHaveLength(1);
      expect(headRow().getAttribute('data-head-nav')).toBe('page');
      expect(headRow().querySelector('button')).toBe(backButton());
      expect(within(headRow()).queryByTestId('overview-title')).toBeNull();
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

  it('shows one Stop on a running agent page, in the box, until there is text to send', async () => {
    await mount({ name: 'run-page-agent' });
    const box = document.querySelector('[data-composer-field] textarea');
    if (!(box instanceof HTMLTextAreaElement)) {
      throw new Error('no message box');
    }

    fireEvent.change(box, { target: { value: '' } });
    expect(shownStops()).toHaveLength(1);
    fireEvent.change(box, { target: { value: 'keep the flag' } });
    expect(shownStops()).toHaveLength(0);
    screen.getByRole('button', { name: 'Send' });
  });

  it('shows the model Auto chose for the agent in its composer', async () => {
    await mount({ name: 'run-page-agent' });

    const routing = screen.getByRole('button', { name: /^Model routing: / });
    expect(routing.getAttribute('aria-label')).toContain('Sonnet 5.5');
    expect(routing.textContent).not.toContain('pinned');
  });
});
