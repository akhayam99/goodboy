// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../../store/storyHarness';
import { resetWorktreeStatusCache } from '../../../../../store/runtime/worktreeStatuses/cache';
import { installFakeResizeObserver } from '../../../../../test/fakeResizeObserver';
import { sceneInvoke, clearSceneInvoke } from '../../../../../test/sceneInvoke';
import { HERO_SCENES } from './hero';

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);
beforeEach(async () => {
  window.localStorage.clear();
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
});

const WAIT = { timeout: 15_000 };

const show = () => {
  const Scene = HERO_SCENES['hero-chat'];
  if (Scene === undefined) {
    throw new Error('Unknown hero scene');
  }
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('the hero scene', () => {
  it('registers the one chat hero', () => {
    expect(Object.keys(HERO_SCENES)).toEqual(['hero-chat']);
  });

  it('shows the agents card with two agents still running and one done', async () => {
    const { container } = show();

    await screen.findByText('1 of 3 done', undefined, WAIT);
    const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-agents-row]'));

    expect(rows).toHaveLength(3);
    expect(rows.filter((row) => within(row).queryByText('Running') !== null)).toHaveLength(2);
    expect(within(rows[0] ?? container).getByText('Done')).toBeInstanceOf(HTMLElement);
    expect(screen.getByText('Key every credit on the processor event id')).toBeInstanceOf(
      HTMLElement,
    );
  });

  it('opens the diff of the file the Implementer is changing on the right', async () => {
    show();
    const drawer = await screen.findByRole('region', { name: 'postCredit.ts' }, WAIT);

    expect(await within(drawer).findByText('event.processorEventId')).toBeInstanceOf(HTMLElement);
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('worktree_diff', {
      worktreePath: '/w/harborline/payments-api',
      baseBranch: 'main',
    });
  });

  it('names the user at the foot of the sidebar', async () => {
    show();

    expect(await screen.findByText('Sam Rivera', undefined, WAIT)).toBeInstanceOf(HTMLElement);
  });
});
