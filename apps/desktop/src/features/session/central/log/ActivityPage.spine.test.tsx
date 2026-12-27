// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import {
  SESSION,
  seedActivityRunScene,
} from '../../../../app/components/MockScene/scenes/activityRunSeed';
import { seedActivityAutoRun } from '../../../../app/components/MockScene/scenes/activity/seedActivityAutoRun';
import { seedC07 } from '../../../../app/components/MockScene/scenes/u25/c07/c07AutoSeed';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../test/sceneInvoke';
import { ActivityPage } from './ActivityPage';

const SETTLE_MS = 2_000;

let useAppStore: StoryStore;

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  useAppStore = await importStore();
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
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
});

const settle = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
};

const renderPage = () =>
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <ActivityPage session={SESSION} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );

const mountSpine = async () => {
  seedC07({ state: 'done', place: 'session' });
  renderPage();
  await settle();
};

const focusLinks = (): ReadonlyArray<HTMLElement> =>
  Array.from(document.querySelectorAll<HTMLElement>('button[title^="Everything"]'));

describe('the Activity page as a list of requests', () => {
  it('draws what was asked, and no kind filter', async () => {
    await mountSpine();

    expect(document.querySelectorAll('[data-work-entry]').length).toBeGreaterThan(0);
    expect(screen.queryByRole('combobox', { name: 'Show activity of one kind' })).toBeNull();
  });

  it('keeps each head a disclosure with its verbs outside it', async () => {
    await mountSpine();

    const head = document.querySelector<HTMLElement>('[data-run-head]');
    expect(head?.getAttribute('aria-expanded')).not.toBeNull();
    expect(head?.getAttribute('aria-controls')).not.toBeNull();
    expect(head?.querySelector('button')).toBeNull();
  });

  it('says the question an entry waits for, and which entries are new', async () => {
    seedActivityRunScene();
    const [asker] = useAppStore.getState().sessionOpenQuestions[SESSION.id] ?? [];
    expect(asker).toBeDefined();
    useAppStore.setState((state) => ({
      sessionPhaseRuns: {
        ...state.sessionPhaseRuns,
        [SESSION.id]: (state.sessionPhaseRuns[SESSION.id] ?? []).map((agent) =>
          agent.id === asker?.createdByAgentId
            ? { ...agent, lastFinishedAt: new Date().toISOString(), lastViewedAt: null }
            : agent,
        ),
      },
    }));
    renderPage();
    await settle();

    const lines = [...document.querySelectorAll('[data-work-line]')].map(
      (line) => line.textContent,
    );
    expect(lines).toContain(asker?.text);
    expect(lines).not.toContain('Needs your answer');
    expect(screen.getAllByRole('button', { name: /, unread$/ }).length).toBeGreaterThan(0);
  });

  it('narrows the list to one agent and clears the focus again', async () => {
    seedActivityRunScene();
    seedActivityAutoRun({ sessionId: SESSION.id });
    renderPage();
    await settle();
    for (const head of document.querySelectorAll('[data-run-head][aria-expanded="false"]')) {
      fireEvent.click(head);
    }
    await settle();
    const [link] = focusLinks();
    expect(link).toBeDefined();
    if (link === undefined) {
      return;
    }

    fireEvent.click(link);
    await settle();

    const chip = screen.getByText(/^Everything .+ did in /);
    expect(chip).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Clear the agent focus' }));
    await settle();

    expect(screen.queryByText(/^Everything .+ did in /)).toBeNull();
  });
});
