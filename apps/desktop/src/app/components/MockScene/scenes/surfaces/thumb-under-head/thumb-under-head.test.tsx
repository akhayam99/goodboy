// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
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

const WAIT = { timeout: 15_000 };
const PAGES = [
  { page: 'overview', theme: 'dark', id: 'overview-full' },
  { page: 'lead', theme: 'dark', id: 'run-page-lead-next' },
  { page: 'lead', theme: 'light', id: 'run-page-lead-next-light' },
  { page: 'branch', theme: 'dark', id: 'branch-open' },
  { page: 'branch', theme: 'light', id: 'branch-threads-new-light' },
] as const;

beforeAll(async () => {
  installFakeResizeObserver();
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
  vi.unstubAllGlobals();
});

type OverflowParams = {
  readonly viewport: HTMLElement;
};

const overflow = ({ viewport }: OverflowParams): void => {
  Object.defineProperty(viewport, 'scrollHeight', { value: 2000, configurable: true });
  Object.defineProperty(viewport, 'clientHeight', { value: 600, configurable: true });
};

describe('the scroll track under the head', () => {
  it.each(PAGES)(
    'starts at the head bottom on the $page page ($theme)',
    async ({ id }) => {
      const Scene = MOCK_SCENES[id];
      if (Scene === undefined) {
        throw new Error(`scene ${id} is not registered`);
      }
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        callback(0);
        return 0;
      });
      vi.stubGlobal('cancelAnimationFrame', () => undefined);
      const { container } = render(
        <ToastProvider>
          <Scene />
        </ToastProvider>,
      );

      const track = await waitFor(() => {
        const viewport = container.querySelector<HTMLElement>('[data-page-scroller]');
        if (viewport === null) {
          throw new Error('no page scroller');
        }
        overflow({ viewport });
        act(() => {
          fireEvent.scroll(viewport);
        });
        const found = viewport.parentElement?.querySelector('[data-slot="scroll-track"]');
        if (found == null) {
          throw new Error('no track');
        }
        return found;
      }, WAIT);
      expect(track.hasAttribute('data-under-pinned')).toBe(true);
    },
    20_000,
  );
});
