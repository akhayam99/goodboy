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
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type StepId, type WorkflowRunId } from '@goodboy/types';
import { aSession, aWorkflowRun, anAgent } from '@goodboy/types/testing';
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
import { RunsLanding } from '.';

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
      <RunsLanding session={session} isShown={isShown} />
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

  it('lists every run of the session, even when there is only one', () => {
    const latest = aNowAgent({
      key: 'only',
      name: 'Fix the Northwind links',
      status: 'running',
      kind: 'auto',
    });
    useAppStore.setState({ sessionPhaseRuns: { [NOW_SESSION]: [{ ...latest, ordinal: 1 }] } });
    useAppStore
      .getState()
      .navigate({ to: sessionPlace({ sessionId: NOW_SESSION, lens: 'workflows' }) });
    const before = top();

    renderPane();

    expect(screen.getAllByRole('list', { name: 'Runs' })).toHaveLength(1);
    expect(screen.getAllByText('Fix the Northwind links')).toHaveLength(1);
    expect(box()).toBeNull();
    expect(top()).toEqual(before);
  });

  it('lists every Lead and opens one on a click', async () => {
    const latest = seedLeads();
    useAppStore
      .getState()
      .navigate({ to: sessionPlace({ sessionId: NOW_SESSION, lens: 'workflows' }) });

    renderPane();

    expect(screen.getAllByText('Triage notify-relay alerts')).toHaveLength(1);
    fireEvent.click(screen.getByText('Fix the Northwind links'));

    await waitFor(() =>
      expect(top().place).toMatchObject({ view: { lens: 'workflows', agentId: latest.id } }),
    );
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

const OLDER_RUN = brandId<WorkflowRunId>({ value: 'mock-run-ledger-older' });

const seedOlderRun = () => {
  const step = anAgent({
    sessionId: NOW_SESSION,
    name: 'Review the ledger-core refunds',
    status: 'failed',
    workflowRunId: OLDER_RUN,
    stepId: brandId<StepId>({ value: 'mock-step-review' }),
  });
  useAppStore.setState({
    sessions: [{ ...session, workflowRuns: [aWorkflowRun({ id: OLDER_RUN })] }],
    sessionPhaseRuns: { [NOW_SESSION]: [step] },
  });
  return step;
};

describe('a session with no Lead and one older run', () => {
  it('opens the run as the Overview, never as a blank page', () => {
    seedOlderRun();

    useAppStore.getState().navigate({
      to: sessionPlace({
        sessionId: NOW_SESSION,
        lens: 'workflows',
        target: { kind: 'run', runId: OLDER_RUN },
      }),
    });

    expect(top().place).toMatchObject({ view: { lens: null, agentId: null, target: null } });
  });

  it('shows the Start a run field on the Runs lens and never replaces itself', async () => {
    seedOlderRun();
    useAppStore
      .getState()
      .navigate({ to: sessionPlace({ sessionId: NOW_SESSION, lens: 'workflows' }) });
    const before = top();

    renderPane();
    await act(async () => undefined);

    expect(box()).not.toBeNull();
    expect(top()).toEqual(before);
  });

  it('goes Up from a step agent of the run to the Overview, and Forward returns to the agent', () => {
    const step = seedOlderRun();
    useAppStore.getState().navigate({
      to: sessionPlace({
        sessionId: NOW_SESSION,
        lens: 'workflows',
        agentId: step.id,
        target: { kind: 'run', runId: OLDER_RUN },
      }),
    });
    expect(top().place).toMatchObject({ view: { agentId: step.id, target: null } });

    useAppStore.getState().up();

    expect(top().place).toEqual(sessionPlace({ sessionId: NOW_SESSION }));

    useAppStore.getState().forward();

    expect(top().place).toMatchObject({ view: { agentId: step.id } });
  });
});
