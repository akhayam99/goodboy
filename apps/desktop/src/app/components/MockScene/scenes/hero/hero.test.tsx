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

type ShowParams = {
  readonly id?: string;
};

const show = ({ id = 'hero-chat' }: ShowParams = {}) => {
  const Scene = HERO_SCENES[id];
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
  it('registers the chat hero and the two desk heroes', () => {
    expect(Object.keys(HERO_SCENES)).toEqual(['hero-chat', 'hero-desk', 'hero-desk-glass']);
  });

  it('shows the agents card with all three agents done', async () => {
    const { container } = show();

    await screen.findByText('3 of 3 done', undefined, WAIT);
    const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-agents-row]'));

    expect(rows).toHaveLength(3);
    expect(rows.map((row) => row.getAttribute('data-state'))).toEqual(['done', 'done', 'done']);
    expect(screen.queryByRole('button', { name: 'Stop run' })).toBeNull();
    expect(
      screen.getByText('Rows stream in pages of 5,000. The timing test runs in 6 s.'),
    ).toBeInstanceOf(HTMLElement);
  });

  it('opens a second session beside the chat on its overview with its goal', async () => {
    show();

    expect(
      await screen.findByText(
        'Key every credit on the processor event id, so a retried Northwind webhook posts once.',
        undefined,
        WAIT,
      ),
    ).toBeInstanceOf(HTMLElement);
    expect(
      screen.getByText('Speed up the payout export, with a test and a review.'),
    ).toBeInstanceOf(HTMLElement);
  });

  it('names the user at the foot of the sidebar', async () => {
    show();

    expect(await screen.findByText('Sam Rivera', undefined, WAIT)).toBeInstanceOf(HTMLElement);
  });

  it('opens the desk with a checkout page in the browser and the dev server below', async () => {
    const { container } = show({ id: 'hero-desk' });

    expect(await screen.findByText('Order summary', undefined, WAIT)).toBeInstanceOf(HTMLElement);
    expect(container.querySelector('[data-browser-view] [data-hero-desk-site]')).not.toBeNull();
    expect(screen.getByText('Pay $648.00')).toBeInstanceOf(HTMLElement);
  });

  it('opens the glass desk with two agents done, one reviewing and no browser', async () => {
    const { container } = show({ id: 'hero-desk-glass' });

    expect(await screen.findByText('2 of 3 done', undefined, WAIT)).toBeInstanceOf(HTMLElement);
    expect(screen.getByText('Review the diff against main')).toBeInstanceOf(HTMLElement);
    expect(screen.getByText('Sam Rivera')).toBeInstanceOf(HTMLElement);
    expect(container.querySelector('[data-browser-view]')).toBeNull();
  });
});
