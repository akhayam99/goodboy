// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { SESSION_HEAD_SCENES } from './session-head';

const VIEW_PX = 600;
const CONTENT_PX = 4000;
const WAIT = { timeout: 20_000 } as const;
const TEST_MS = 30_000;

type SceneName = keyof typeof SESSION_HEAD_SCENES;

beforeAll(async () => {
  await importStore();
  await import('../../BoardSessionView');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  installFakeResizeObserver();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(CONTENT_PX);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(VIEW_PX);
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  clearSceneInvoke();
});

type MountParams = {
  readonly name: SceneName;
};

const mount = async ({ name }: MountParams): Promise<void> => {
  const Scene = SESSION_HEAD_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await waitFor(
    () =>
      expect(
        document.querySelector('[data-session-head-frame] [data-page-scroller]'),
      ).not.toBeNull(),
    WAIT,
  );
  expect(screen.queryByText('Something went wrong')).toBeNull();
};

const bandOf = (): HTMLElement => {
  const band = document.querySelector<HTMLElement>('[data-session-head-band]');
  if (band === null) {
    throw new Error('no head band');
  }
  return band;
};

const READ: ReadonlyArray<SceneName> = ['session-head-branch', 'session-head-branch-light'];

describe('the session head scenes', () => {
  it.each(READ)(
    '%s keeps the head as it is while the page scrolls',
    async (name) => {
      await mount({ name });
      const viewport = document.querySelector<HTMLElement>(
        '[data-session-head-frame] [data-page-scroller]',
      );
      const band = bandOf();
      const before = band.innerHTML;

      viewport?.dispatchEvent(new WheelEvent('wheel', { deltaY: 900, bubbles: true }));
      if (viewport !== null) {
        viewport.scrollTop = 900;
      }
      viewport?.dispatchEvent(new Event('scroll'));

      expect(band.hasAttribute('data-head-fold')).toBe(false);
      expect(band.getAnimations()).toHaveLength(0);
      expect(band.innerHTML).toBe(before);
    },
    TEST_MS,
  );
});
