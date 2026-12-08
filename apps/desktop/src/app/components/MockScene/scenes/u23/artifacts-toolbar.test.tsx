// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../registry';
import { U23_LISTS_SCENES } from './lists';

const WAIT = { timeout: 15_000 };

const THEMES = ['dark', 'light'] as const;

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
  document.documentElement.removeAttribute('data-theme');
});

describe('the artifacts toolbar scenes', () => {
  it.each(THEMES)('registers the %s scene for the capture', (theme) => {
    const id = `artifacts-toolbar-${theme}`;

    expect(U23_LISTS_SCENES[id]).toBeDefined();
    expect(MOCK_SCENES[id]).toBe(U23_LISTS_SCENES[id]);
  });

  it.each(THEMES)(
    'draws the filters and the files action in one row, with a zero filter and no count, in %s',
    async (theme) => {
      const Scene = U23_LISTS_SCENES[`artifacts-toolbar-${theme}`];
      if (Scene === undefined) {
        throw new Error('no artifacts toolbar scene');
      }
      const { container } = render(
        <ToastProvider>
          <Scene />
        </ToastProvider>,
      );

      const files = await screen.findByRole(
        'button',
        { name: 'Import a wireframe or show the folder' },
        WAIT,
      );
      expect(document.documentElement.getAttribute('data-theme')).toBe(
        theme === 'light' ? 'light' : null,
      );
      const toolbars = container.querySelectorAll('[data-slot="list-toolbar"]');
      expect(toolbars).toHaveLength(1);
      const tabs = screen.getByRole('tablist', { name: 'Artifact kind' });
      expect(toolbars[0]?.contains(tabs)).toBe(true);
      expect(toolbars[0]?.contains(files)).toBe(true);
      const wireframes = screen.getByRole('tab', { name: 'Wireframes' });
      const all = screen.getByRole('tab', { name: /^All/ });
      expect(wireframes.querySelector('[data-muted-count]')).toBeNull();
      expect(all.querySelector('[data-muted-count]')).not.toBeNull();
    },
  );
});
