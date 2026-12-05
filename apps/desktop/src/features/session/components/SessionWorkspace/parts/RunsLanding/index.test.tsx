// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { currentStack } from '../../../../../../store/slices/navigation/currentStack';
import { sessionPlace } from '../../../../../../store/slices/navigation/place';
import { aNowAgent, NOW_SESSION } from '../../../../central/now/testing/nowModelOf';
import { openStartRun } from '../../../../startRun/openStartRun';
import { WorkflowsPane } from '../WorkflowsPane';

const session = aSession({ id: NOW_SESSION });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentWorkspaceId: session.workspaceId,
    currentSessionId: NOW_SESSION,
    sessions: [session],
    sessionPhaseRuns: { [NOW_SESSION]: [] },
  });
});

afterEach(cleanup);

const seedLeads = () => {
  const older = aNowAgent({
    key: 'older',
    name: 'Triage notify-relay alerts',
    status: 'completed',
    kind: 'auto',
  });
  const latest = aNowAgent({
    key: 'latest',
    name: 'Fix the Northwind links',
    status: 'running',
    kind: 'auto',
  });
  useAppStore.setState({
    sessionPhaseRuns: {
      [NOW_SESSION]: [
        { ...older, ordinal: 1 },
        { ...latest, ordinal: 2 },
      ],
    },
  });
  return latest;
};

const renderPane = ({ isShown = true }: { readonly isShown?: boolean } = {}) =>
  render(
    <ToastProvider>
      <WorkflowsPane session={session} isShown={isShown} />
    </ToastProvider>,
  );

const top = () => {
  const stack = currentStack(useAppStore.getState());
  return { place: stack.entries[stack.index]?.place, size: stack.entries.length };
};

const box = () => screen.queryByRole('textbox', { name: 'Start a run' });

describe('RunsLanding', () => {
  it('is the Start a run field alone when the session has no run', () => {
    useAppStore
      .getState()
      .navigate({ to: sessionPlace({ sessionId: NOW_SESSION, lens: 'workflows' }) });

    renderPane();

    expect(box()).not.toBeNull();
    expect(screen.queryByRole('list', { name: 'Runs' })).toBeNull();
  });

  it('replaces an empty Runs entry with the newest Lead, so Back never returns to it', async () => {
    const latest = seedLeads();
    useAppStore.getState().navigate({ to: sessionPlace({ sessionId: NOW_SESSION }) });
    useAppStore
      .getState()
      .navigate({ to: sessionPlace({ sessionId: NOW_SESSION, lens: 'workflows' }) });
    const before = top().size;

    renderPane();

    await waitFor(() =>
      expect(top().place).toMatchObject({ view: { lens: 'workflows', agentId: latest.id } }),
    );
    expect(top().size).toBe(before);
    expect(box()).toBeNull();
  });

  it('keeps the form for a start request even when a Lead exists', async () => {
    seedLeads();
    openStartRun({ sessionId: NOW_SESSION, text: 'Limit webhook retries' });

    renderPane();
    await act(async () => undefined);

    expect(box()).not.toBeNull();
    expect(top().place).toMatchObject({ view: { lens: 'workflows', agentId: null } });
  });

  it('does nothing while a run page covers it', async () => {
    seedLeads();
    useAppStore
      .getState()
      .navigate({ to: sessionPlace({ sessionId: NOW_SESSION, lens: 'workflows' }) });
    const before = top();

    const { container } = renderPane({ isShown: false });
    await act(async () => undefined);

    expect(top()).toEqual(before);
    expect(container.textContent).toBe('');
  });
});
