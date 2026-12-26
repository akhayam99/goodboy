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

type ShowParams = {
  readonly id: keyof typeof HOME_PLACE_SCENES;
};

const show = ({ id }: ShowParams) => {
  const Scene = HOME_PLACE_SCENES[id];
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

const says = (sentence: string): Promise<void> =>
  waitFor(
    () =>
      expect(document.querySelector('[data-home-sentence]')?.textContent).toBe(`Home. ${sentence}`),
    WAIT,
  );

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

describe('the Home scenes', () => {
  it('shows a full day: what waits, what works, what comes and what happened', async () => {
    show({ id: 'home-full' });

    await says('Two things wait for you, two sessions are at work.');
    expect(screen.queryByRole('button', { name: 'Home' })).toBeNull();
    screen.getByRole('button', { name: 'Help' });
    const work = screen.getByRole('region', { name: 'At work' });
    expect(within(work).getAllByRole('listitem')).toHaveLength(2);
    const later = await screen.findByRole('region', { name: /^(Later today|Tomorrow)$/ }, WAIT);
    expect(within(later).getAllByRole('listitem').length).toBeGreaterThan(0);
    const trace = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[data-home-trace]');
      expect(found).not.toBeNull();
      return found ?? document.body;
    }, WAIT);
    expect(trace.textContent).toContain('Weekly dependency sweep');
  });

  it('counts what waits the same as the Board', async () => {
    show({ id: 'home-crowd' });
    await says('Nine things wait for you, six sessions are at work.');
    expect(
      within(screen.getByRole('list', { name: 'Next in line' })).getAllByRole('listitem'),
    ).toHaveLength(4);
    screen.getByRole('button', { name: '4 more on the Board' });
    cleanup();

    render(
      <ToastProvider>
        <WorkspaceBoard workspaceId={WORKSPACE_ID} />
      </ToastProvider>,
    );

    await waitFor(
      () => expect(document.querySelectorAll('[data-needs-you-card]')).toHaveLength(9),
      WAIT,
    );
    expect(document.querySelectorAll('[data-lane="running"] [data-select-id]')).toHaveLength(6);
  });

  it('turns a quiet day into the start of the next thing', async () => {
    show({ id: 'home-quiet' });

    await says('Nothing needs you now.');
    const start = screen.getByRole('region', { name: 'Start the next thing' });
    within(start).getByRole('button', { name: /^Go back to / });
    within(start).getByRole('button', { name: /^Open HBL-409/ });
  });

  it('asks one question on the first day', async () => {
    show({ id: 'home-first' });

    await says('What should get done first?');
    expect(document.querySelector('[data-home-trace]')).toBeNull();
    expect(screen.queryByRole('region', { name: 'At work' })).toBeNull();
  });

  it('says when an agent can work again, and keeps what waits beside it', async () => {
    show({ id: 'home-limit' });

    await waitFor(
      () =>
        expect(document.querySelector('[data-home-sentence]')?.textContent).toMatch(
          /^Home\. No agent can work until .+\. Two things wait for you\.$/,
        ),
      WAIT,
    );
    expect(
      within(screen.getByRole('list', { name: 'When each account is back' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(5);
    fireEvent.click(
      within(screen.getByRole('list', { name: 'Next in line' })).getAllByRole('button')[0] ??
        document.body,
    );
    await waitFor(() =>
      expect(document.querySelector('[data-session-need="question"]')).not.toBeNull(),
    );
  });

  it('offers a calendar where the day would be', async () => {
    show({ id: 'home-no-calendar' });

    await screen.findByRole('button', { name: 'Connect a calendar' }, WAIT);
  });

  it('opens the name menu with Home and Impact doors and no Workflows row', async () => {
    show({ id: 'home-full' });

    fireEvent.click(await screen.findByRole('button', { name: /Switch workspace/ }, WAIT));
    await screen.findByLabelText('Open Workspace', undefined, WAIT);
    screen.getByTestId('workspace-door-home');
    screen.getByTestId('workspace-door-impact');
    expect(screen.queryByTestId('workspace-door-workflows')).toBeNull();
  });
});
