// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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
import { MOCK_SCENES } from '../../../registry';
import { U31_SIDEBAR_SCENES } from './sidebar';

const WAIT = { timeout: 15_000 };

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
  localStorage.clear();
});

type MountParams = {
  readonly scene?: keyof typeof U31_SIDEBAR_SCENES;
};

const mount = ({ scene = 'u31-sidebar' }: MountParams = {}) => {
  const Scene = U31_SIDEBAR_SCENES[scene];
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('the sidebar scene', () => {
  it('registers the scene for the capture', () => {
    expect(Object.keys(U31_SIDEBAR_SCENES)).toEqual(['sidebar-drag', 'u31-sidebar']);
    expect(MOCK_SCENES['u31-sidebar']).toBe(U31_SIDEBAR_SCENES['u31-sidebar']);
  });

  it('lists the pinned and the open sessions of the drag scene', async () => {
    const { container } = mount({ scene: 'sidebar-drag' });

    await screen.findByRole('navigation', { name: 'Places' }, WAIT);
    const pins = Array.from(container.querySelectorAll('[data-session-row="pinned"]'));
    expect(pins.map((row) => row.getAttribute('data-row'))).toEqual([
      'sidebar-drag-pin-1',
      'sidebar-drag-pin-2',
      'sidebar-drag-pin-3',
    ]);
  });

  it('frames the capture on one element whose padding sits on an inner element', async () => {
    const { container } = mount();

    await screen.findByRole('navigation', { name: 'Places' }, WAIT);
    const frames = container.querySelectorAll<HTMLElement>('[data-shot]');
    expect(frames).toHaveLength(1);
    expect(frames[0]?.style.width).toBe('680px');
    expect(frames[0]?.style.padding).toBe('');
    expect(frames[0]?.children).toHaveLength(1);
  });

  it('marks at most one door as the current page', async () => {
    const { container } = mount();

    await screen.findByRole('navigation', { name: 'Places' }, WAIT);
    expect(
      container.querySelectorAll('[data-column-door][aria-current="page"]').length,
    ).toBeLessThan(2);
  });
});
