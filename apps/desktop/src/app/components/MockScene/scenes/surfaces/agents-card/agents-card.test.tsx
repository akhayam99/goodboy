// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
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
import { AGENTS_CARD_SCENES } from './agents-card';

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
  readonly id: keyof typeof AGENTS_CARD_SCENES;
};

const mount = ({ id }: MountParams) => {
  const Scene = AGENTS_CARD_SCENES[id];
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

const rowsOf = ({ container }: { readonly container: HTMLElement }) =>
  container.querySelectorAll('[data-agents-row]');

describe('the agents card scenes', () => {
  it('registers the six scenes for the capture', () => {
    expect(Object.keys(AGENTS_CARD_SCENES)).toHaveLength(6);
    for (const [id, Scene] of Object.entries(AGENTS_CARD_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(Scene);
    }
  });

  it.each([
    ['agents-card-1-running', 1, '0 of 1 done'],
    ['agents-card-3-running', 3, '1 of 3 done'],
    ['agents-card-10-running', 10, '4 of 10 done'],
    ['agents-card-1-finished', 1, '1 of 1 done'],
    ['agents-card-3-finished', 3, '3 of 3 done'],
  ] as const)('draws %s as one card with %i rows', async (id, count, progress) => {
    const { container } = mount({ id });

    await screen.findByText(progress, undefined, WAIT);
    expect(screen.getAllByRole('group', { name: 'Build' })).toHaveLength(1);
    expect(rowsOf({ container })).toHaveLength(count);
  });

  it('folds the nine finished agents of the settled ten and keeps the failed one open', async () => {
    const { container } = mount({ id: 'agents-card-10-finished' });

    await screen.findByText('9 of 10 done', undefined, WAIT);
    expect(rowsOf({ container })).toHaveLength(1);
    expect(rowsOf({ container })[0]?.getAttribute('data-state')).toBe('failed');
    screen.getByRole('button', { name: 'Show 9 finished' });
  });

  it('shows the amber ask on the running three', async () => {
    const { container } = mount({ id: 'agents-card-3-running' });

    await screen.findByText('1 of 3 done', undefined, WAIT);
    expect(container.querySelector('[data-agents-row][data-state="needsYou"]')).not.toBeNull();
    expect(container.querySelector('[data-segment="running"]')).not.toBeNull();
  });
});
