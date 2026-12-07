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

const foldOf = (): string | null =>
  document.querySelector('[data-session-head-band]')?.getAttribute('data-head-fold') ?? null;

const FOLDED: ReadonlyArray<SceneName> = [
  'session-head-folded-lead',
  'session-head-folded-lead-light',
  'session-head-folded-branch',
  'session-head-folded-branch-light',
];

const OPEN: ReadonlyArray<SceneName> = ['session-head-branch', 'session-head-branch-light'];

describe('the session head scenes', () => {
  it.each(FOLDED)(
    '%s folds the head to one row',
    async (name) => {
      await mount({ name });

      await waitFor(() => expect(foldOf()).toBe('folded'), WAIT);
    },
    TEST_MS,
  );

  it.each(OPEN)(
    '%s keeps the head open',
    async (name) => {
      await mount({ name });

      expect(foldOf()).not.toBe('folded');
    },
    TEST_MS,
  );
});
