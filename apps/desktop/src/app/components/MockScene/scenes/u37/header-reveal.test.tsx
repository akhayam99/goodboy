// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../registry';
import { U37_HEADER_REVEAL_SCENES } from './header-reveal';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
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
});

type MountParams = {
  readonly id: string;
};

const mount = ({ id }: MountParams) => {
  const Scene = U37_HEADER_REVEAL_SCENES[id];
  if (Scene === undefined) {
    throw new Error(`no scene ${id}`);
  }
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

const revealHeader = (): HTMLElement => {
  const header = document.querySelector<HTMLElement>('[data-slot="reveal-header"]');
  if (header === null) {
    throw new Error('the Branch page has no reveal header');
  }
  return header;
};

const BRANCH_STILLS = ['u37-header-reveal', 'u37-header-reveal-reading', 'u37-header-reveal-back'];

const PAGE_FAMILIES = Object.keys(U37_HEADER_REVEAL_SCENES).filter(
  (id) => !BRANCH_STILLS.includes(id),
);

const SCENE_WAIT = { timeout: 5000 };

describe('u37 header reveal scenes', () => {
  it('registers every scene', () => {
    Object.keys(U37_HEADER_REVEAL_SCENES).forEach((id) => {
      expect(MOCK_SCENES[id]).toBeDefined();
    });
  });

  it.each(BRANCH_STILLS)(
    'draws %s with the session crumbs above the header that steps aside',
    async (id) => {
      mount({ id });

      const crumbs = await screen.findByRole('navigation', { name: 'Breadcrumb' });
      const title = await screen.findByRole('heading', { level: 1 });
      expect(revealHeader().contains(title)).toBe(true);
      expect(revealHeader().contains(crumbs)).toBe(false);
      await waitFor(() => expect(document.querySelector('[data-page-scroller]')).not.toBeNull());
    },
  );

  it.each(PAGE_FAMILIES)('draws %s with its title in a header that steps aside', async (id) => {
    mount({ id });

    await waitFor(() => {
      const titles = [
        ...document.querySelectorAll(
          '[data-slot="reveal-header"] :is(h1, h2), [data-session-head] h1',
        ),
      ];
      expect(titles.length).toBeGreaterThan(0);
    }, SCENE_WAIT);
  });
});
