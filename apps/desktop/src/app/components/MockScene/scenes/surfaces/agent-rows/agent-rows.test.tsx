// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../../registry';
import { AGENT_ROWS_SCENES } from './agent-rows';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

type MountParams = {
  readonly id: keyof typeof AGENT_ROWS_SCENES;
};

const mount = async ({ id }: MountParams) => {
  const Scene = AGENT_ROWS_SCENES[id];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await screen.findAllByRole('group', { name: 'Build' }, WAIT);
};

const newsOf = (): ReadonlyArray<string | null> =>
  [...document.querySelectorAll('[data-agent-fact]')].map((news) => news.textContent);

describe('the agent rows scenes', () => {
  it('registers every scene, each wide and at 360', () => {
    const ids = Object.keys(AGENT_ROWS_SCENES);
    expect(ids.filter((id) => MOCK_SCENES[id] === undefined)).toEqual([]);
    expect(ids.filter((id) => id.endsWith('-360'))).toHaveLength(ids.length / 2);
  });

  it('says the news of every state on line two', async () => {
    await mount({ id: 'agent-rows-states' });

    expect(newsOf()).toEqual([
      'Two tests still fail. The Lead is on it.',
      'No problem found.',
      'You stopped it. What it wrote is kept.',
      'Editing creditWriter.ts',
      'Running pnpm test, with 2 helpers',
    ]);
  });

  it('opens why a provider moved under its row', async () => {
    await mount({ id: 'agent-rows-work' });

    fireEvent.click(screen.getByRole('button', { name: '2nd try' }));

    screen.getByText(
      'Cursor stopped: out of quota. The work went on with Claude, from the same files.',
    );
  });

  it('opens one ask under its agent and keeps the next one as a line under its own', async () => {
    await mount({ id: 'agent-rows-asks' });

    expect(screen.getAllByRole('group', { name: 'Run this command?' })).toHaveLength(1);
    screen.getByText('1 of 2');
    screen.getByRole('button', { name: /^When does a delivery count as stuck\? waits/ });
  });

  it('starts an old run with its first group folded and the live one whole', async () => {
    await mount({ id: 'agent-rows-story' });

    screen.getByRole('button', { name: /^Built and checked it 4 agents/ });
    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(4);
    expect(document.querySelector('[data-auto-live-row]')).toBeNull();
  });
});
