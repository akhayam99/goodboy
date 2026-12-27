// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../shared/components/Toast';
import { applyDocumentTheme } from '../../shared/lib/theme';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../test/sceneInvoke';
import { U25_R4_WORKSPACE_SCENES } from '../../app/components/MockScene/scenes/u25/r4-workspace';

const SETTLE_MS = 2_000;

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  cleanup();
  clearSceneInvoke();
  window.history.replaceState(null, '', '/');
  applyDocumentTheme({ theme: 'dark' });
});

type MountParams = {
  readonly name: keyof typeof U25_R4_WORKSPACE_SCENES;
  readonly search?: string;
};

const mount = async ({ name, search = '' }: MountParams): Promise<void> => {
  window.history.replaceState(null, '', `/${search}`);
  const Scene = U25_R4_WORKSPACE_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
};

const rail = () => screen.getByRole('navigation', { name: 'Places' });

const itemsOf = (): ReadonlyArray<string> =>
  Array.from(
    rail().querySelectorAll('[data-shell-rail-item]'),
    (item) => item.getAttribute('data-shell-rail-item') ?? '',
  );

describe('the sidebar replaces the places rail', () => {
  it.each(['r4-column-dark', 'r4-column-light'] as const)(
    '%s draws the workspace, the places, the sessions and the foot in one 232px sidebar, with no tile rail',
    async (name) => {
      await mount({ name });

      expect(rail().style.width).toBe('var(--goodboy-sidebar-width, 232px)');
      expect(rail().getAttribute('data-shell-rail')).toBe('sidebar');
      expect(itemsOf()).toEqual(
        expect.arrayContaining([
          'workspace',
          'home',
          'board',
          'inbox',
          'chat',
          'calendar',
          'connections',
          'settings',
          'profile',
        ]),
      );
      expect(itemsOf()).not.toContain('new');
      expect(itemsOf()).not.toContain('sessions');
      within(rail()).getByRole('group', { name: 'Sessions' });
      expect(within(rail()).queryByRole('button', { name: /Monitoring|Terminal/ })).toBeNull();
      expect(document.querySelector('[data-fold]')).toBeNull();
    },
  );
});
