// @vitest-environment happy-dom

vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 18, 10, 31));
});
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { resetWorktreeStatusCache } from '../../../../../../store/runtime/worktreeStatuses/cache';
import { HALF_MERGED_SCENES } from './half-merged';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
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

afterAll(() => {
  vi.useRealTimers();
});

type SceneId = keyof typeof HALF_MERGED_SCENES;

type ShowParams = {
  readonly id: SceneId;
};

const show = ({ id }: ShowParams) => {
  const Scene = HALF_MERGED_SCENES[id];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('the half merged scenes', () => {
  it.each(['half-merged-light', 'half-merged-dark'] as const)(
    'keeps the session in review with its open and merged requests in %s',
    async (id) => {
      show({ id });

      const card = (await screen.findByText('Acme appointment card', undefined, WAIT)).closest(
        'article',
      );
      if (card === null) {
        throw new Error('The half merged card is missing.');
      }
      expect(card.closest('[data-lane]')?.getAttribute('data-lane')).toBe('review');
      expect(within(card).getAllByText(/1 of 2 pull requests merged/).length).toBeGreaterThan(0);
      within(card).getByText(/^#63/);
      within(card).getByText('#92');
    },
  );
});
