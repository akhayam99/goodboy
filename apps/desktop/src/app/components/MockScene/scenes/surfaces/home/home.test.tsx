// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { WorkspaceBoard } from '../../../../../../features/workspace/components/StageBoard/WorkspaceBoard';
import { WORKSPACE_ID } from '../../BoardScene';
import { HOME_PLACE_SCENES } from './home';

const WAIT = { timeout: 15_000 };

const HOME_NEXT_UP = HOME_PLACE_SCENES['home-next-up'];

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

afterEach(async () => {
  cleanup();
  localStorage.clear();
  await Promise.all([
    import('../../../../KeepAliveWorkSurface'),
    import('../../../../../../features/session/components/SessionDraftPane'),
  ]);
});

describe('the Home place scenes', () => {
  it.each(Object.entries(HOME_PLACE_SCENES).filter(([id]) => id.startsWith('home-place')))(
    'shows Home with its row lit in %s, with its page guide button and no usage or spend card',
    async (_id, Scene) => {
      render(
        <ToastProvider>
          <Scene />
        </ToastProvider>,
      );

      await screen.findByRole('heading', { name: 'Home' }, WAIT);

      expect(screen.getByRole('button', { name: 'Home' }).getAttribute('aria-current')).toBe(
        'page',
      );
      await waitFor(() =>
        expect(document.querySelector('[data-home-widget="needsYou"]')).not.toBeNull(),
      );
      expect(document.querySelector('[data-home-widget="nextUp"]')).toBeNull();
      await screen.findByRole('button', { name: 'Connect a calendar' }, WAIT);
      expect(document.querySelector('[data-home-widget="branchesToClean"]')).not.toBeNull();
      expect(document.querySelector('[data-home-widget="sessionsToFinish"]')).toBeNull();
      screen.getByRole('button', { name: 'Help' });
      expect(document.querySelector('[data-home-widget="providerLimits"]')).toBeNull();
      expect(document.querySelector('[data-home-widget="spend"]')).toBeNull();
    },
  );

  it('shows the Next meetings card with the next meeting when a calendar is connected', async () => {
    render(
      <ToastProvider>
        <HOME_NEXT_UP />
      </ToastProvider>,
    );

    const card = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[data-home-widget="nextUp"]');
      expect(found?.textContent).toContain('Northwind sync: payments-api rollout');
      return found;
    }, WAIT);
    expect(card?.textContent).toContain('Next meetings');
    expect(
      within(card ?? document.body).getAllByRole('button', { name: /^Join call for / }).length,
    ).toBeGreaterThan(0);
  });

  it('counts what needs you once: the hero, the badge and the rows agree', async () => {
    const Scene = HOME_PLACE_SCENES['home-busy'];
    render(
      <ToastProvider>
        <Scene />
      </ToastProvider>,
    );

    await waitFor(() =>
      expect(document.querySelector('[data-home-widget="needsYou"]')).not.toBeNull(),
    );
    const card = document.querySelector('[data-home-widget="needsYou"]') ?? document.body;
    const rows = card.querySelectorAll('li').length;
    const finish = document.querySelector('[data-home-widget="sessionsToFinish"]');

    expect(card.querySelector('[data-count-badge]')?.textContent).toBe(String(rows));
    expect(finish?.textContent).toContain(`${rows} need you`);
  });

  it('puts every session in the same bucket as the Board', async () => {
    const Scene = HOME_PLACE_SCENES['home-busy'];
    render(
      <ToastProvider>
        <Scene />
      </ToastProvider>,
    );
    await waitFor(() =>
      expect(document.querySelector('[data-home-widget="sessionsToFinish"]')).not.toBeNull(),
    );
    const legend =
      document.querySelector('[data-home-widget="sessionsToFinish"]')?.textContent ?? '';
    const home = (word: string): number =>
      Number(new RegExp(`(\\d+) ${word}`).exec(legend)?.[1] ?? 0);
    cleanup();

    render(
      <ToastProvider>
        <WorkspaceBoard workspaceId={WORKSPACE_ID} />
      </ToastProvider>,
    );
    await waitFor(() => expect(document.querySelector('[data-lane="running"]')).not.toBeNull());
    const lane = (key: string): number =>
      document.querySelectorAll(`[data-lane="${key}"] [data-select-id]`).length;

    expect(home('running')).toBe(lane('running'));
    expect(home('in review')).toBe(lane('review'));
    expect(home('open')).toBe(lane('building'));
    expect(home('need you')).toBe(document.querySelectorAll('[data-needs-you-card]').length);
  });

  it('draws a busy Home from its saved layout, with the rest under Hidden and a handle on each card', async () => {
    const Scene = HOME_PLACE_SCENES['home-busy'];

    render(
      <ToastProvider>
        <Scene />
      </ToastProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Customize' }, WAIT));
    await screen.findByRole('button', { name: 'Show long running' }, WAIT);
    screen.getByRole('button', { name: 'Show spend' });
    const cells = document.querySelectorAll('[data-home-cell]');
    expect(cells.length).toBeGreaterThanOrEqual(4);
    expect(document.querySelectorAll('[data-widget-grip]')).toHaveLength(cells.length);
    expect(document.querySelectorAll('[data-widget-resize]').length).toBeGreaterThan(0);
  });

  it('opens the name menu on the busy Home with workspaces only', async () => {
    const Scene = HOME_PLACE_SCENES['home-busy'];

    render(
      <ToastProvider>
        <Scene />
      </ToastProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Switch workspace/ }, WAIT));
    const dialog = await screen.findByRole('dialog', { name: 'Switch or open a workspace' }, WAIT);
    const names = within(dialog)
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(names.slice(-2)).toEqual(['New workspace', 'Workspace settings']);
    expect(within(dialog).queryByRole('button', { name: /^(Home|Impact|Workflows)$/ })).toBeNull();
  });
});
