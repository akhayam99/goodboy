// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { getSetting, insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type Project,
  type ProjectId,
} from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  STORY_NOW,
  buildStoryProject,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import { runRoutesKey } from '../../../session/startRun/runRoutesSetting';
import { FirstSessionStep } from './FirstSessionStep';

let useAppStore: StoryStore;

type StoryState = ReturnType<StoryStore['getState']>;

const ACME = aWorkspace({ name: 'Acme' });

const AGENT = brandId<AgentId>({ value: 'agent-acme-web' });

const ACME_WEB: Project = buildStoryProject({
  workspaceId: ACME.id,
  id: brandId<ProjectId>({ value: 'project-acme-web' }),
  name: 'acme-web',
  rootPath: '/mock/Code/acme-web',
  kind: 'repo',
  baseBranch: 'main',
});

const LINEAR_ISSUES = [
  {
    id: 'mock-linear-acm-112',
    identifier: 'ACM-112',
    title: 'Checkout submits twice on a slow network',
    description: null,
    url: 'https://example.invalid/linear/ACM-112',
    state: { name: 'Todo', type: 'unstarted' },
    team: { key: 'ACM' },
    updatedAt: STORY_NOW,
  },
  {
    id: 'mock-linear-acm-113',
    identifier: 'ACM-113',
    title: 'Refund totals drift on partial captures',
    description: null,
    url: 'https://example.invalid/linear/ACM-113',
    state: { name: 'Todo', type: 'unstarted' },
    team: { key: 'ACM' },
    updatedAt: STORY_NOW,
  },
];

const FIRST_TASK = 'Retry failed payouts with backoff in acme-web';

const connectLinear = () =>
  useAppStore.setState({
    workspaceIntegrations: {
      [ACME.id]: [
        {
          id: brandId<IntegrationBindingId>({ value: 'binding-linear' }),
          workspaceId: ACME.id,
          projectId: null,
          credentialId: brandId<IntegrationCredentialId>({ value: 'credential-linear' }),
          provider: 'linear',
          config: { workspaceUrlKey: 'acme', viewerUserId: 'viewer-dana', viewerName: 'Dana K.' },
          createdAt: STORY_NOW,
          updatedAt: STORY_NOW,
        },
      ],
    },
  });

const renderStep = () => {
  const handlers = {
    onStarted: vi.fn(),
    onSkip: vi.fn(),
    onOpenTools: vi.fn(),
  };
  render(
    <ToastProvider>
      <FirstSessionStep
        workspaceId={ACME.id}
        folder={ACME_WEB}
        mode="full"
        isLocked={false}
        onBack={() => undefined}
        {...handlers}
      />
    </ToastProvider>,
  );
  return handlers;
};

const field = () => {
  const input = screen.getByRole('textbox', { name: 'Start a run' });
  if (!(input instanceof HTMLTextAreaElement)) {
    throw new Error('the Start a run field is not a text area');
  }
  return input;
};

const stubStart = () => {
  const session = aSession({ workspaceId: ACME.id, goal: FIRST_TASK });
  const spawnAgent = vi.fn<StoryState['spawnAgent']>(async () => AGENT);
  const startSessionFromDraft = vi.fn<StoryState['startSessionFromDraft']>(async ({ start }) => {
    if (start.kind === 'workflow-run') {
      await start.run(session);
    }
    if (start.kind === 'task' && start.then?.kind === 'workflow-run') {
      await start.then.run(session);
    }
    return session;
  });
  const openSessionDraft = vi.fn<StoryState['openSessionDraft']>();
  useAppStore.setState({
    spawnAgent,
    startSessionFromDraft,
    openSessionDraft,
    sessions: [session],
  });
  return { session, spawnAgent, startSessionFromDraft, openSessionDraft };
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: ACME });
  useAppStore.setState({
    workspaces: [ACME],
    currentWorkspaceId: ACME.id,
    projects: [ACME_WEB],
  });
  stubStoryInvoke({ linear_fetch_assigned_issues: LINEAR_ISSUES });
});

afterEach(cleanup);

describe('FirstSessionStep with no task source', () => {
  it('asks for a real first task on an empty Goal field, with no starters and no Scout', () => {
    renderStep();

    screen.getByRole('heading', { name: 'Write your first task' });
    expect(field().value).toBe('');
    screen.getByRole('region', { name: 'Start a run' });
    expect(screen.queryByRole('group', { name: 'Starters' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Ask about the code' })).toBeNull();
    expect(screen.queryByText(/Scout/)).toBeNull();
    expect(screen.queryByRole('button', { name: /draft the brief/i })).toBeNull();
  });

  it('shows one settings line and Start, with plan and model behind Change', () => {
    renderStep();

    const group = screen.getByRole('group', { name: 'Run settings' });
    expect(group.textContent).toContain('Lead plans it');
    expect(screen.queryByRole('tablist', { name: 'Plan' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Where it runs' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Change' }));

    screen.getByRole('tablist', { name: 'Plan' });
    screen.getByRole('group', { name: 'Where it runs' });
  });

  it('marks the Start button as the setup demo anchor for the playground', () => {
    renderStep();

    const anchored = document.querySelector('[data-demo-anchor="setup-first-start"]');
    expect(anchored?.textContent).toContain('Start');
    expect(anchored?.closest('[aria-label="Start a run"]')).not.toBeNull();
  });

  it('puts the folder in the draft so the session mounts it', () => {
    renderStep();

    expect(useAppStore.getState().sessionDrafts[ACME.id]?.projectIds).toEqual([ACME_WEB.id]);
  });

  it('holds Start until a task is written', () => {
    renderStep();

    expect(screen.getByRole('button', { name: /^start$/i }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(field(), { target: { value: FIRST_TASK } });
    expect(screen.getByRole('button', { name: /^start$/i }).hasAttribute('disabled')).toBe(false);
  });

  it('starts a Lead in a new session, keeps its route and finishes setup', async () => {
    const { session, spawnAgent, startSessionFromDraft } = stubStart();
    const handlers = renderStep();
    fireEvent.change(field(), { target: { value: FIRST_TASK } });

    fireEvent.click(screen.getByRole('button', { name: /^start$/i }));

    await waitFor(() => expect(handlers.onStarted).toHaveBeenCalledOnce());
    expect(startSessionFromDraft).toHaveBeenCalledWith({
      workspaceId: ACME.id,
      start: expect.objectContaining({
        kind: 'workflow-run',
        goal: expect.stringContaining(FIRST_TASK),
      }),
    });
    expect(spawnAgent).toHaveBeenCalledWith(
      session.id,
      expect.objectContaining({ kindOverride: 'auto', initialPrompt: FIRST_TASK }),
    );
    const stored = await getSetting(storySqlite(), runRoutesKey({ sessionId: session.id }));
    expect(JSON.parse(stored ?? '{}')[AGENT]).toMatchObject({ shape: 'lead' });
  });

  it('starts a Lead for a question-shaped goal too, and Change still offers One agent', async () => {
    const { session, startSessionFromDraft } = stubStart();
    const handlers = renderStep();
    fireEvent.change(field(), { target: { value: 'Why does ledger-core retry twice?' } });

    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    screen.getByRole('tab', { name: /^One agent/ });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    fireEvent.click(screen.getByRole('button', { name: /^start$/i }));

    await waitFor(() => expect(handlers.onStarted).toHaveBeenCalledOnce());
    expect(startSessionFromDraft).toHaveBeenCalledOnce();
    const stored = await getSetting(storySqlite(), runRoutesKey({ sessionId: session.id }));
    expect(JSON.parse(stored ?? '{}')[AGENT]).toMatchObject({ shape: 'lead' });
  });

  it('keeps the text and reads Retry when the session does not start', async () => {
    useAppStore.setState({
      startSessionFromDraft: vi.fn<StoryState['startSessionFromDraft']>(async () => {
        throw new Error('the worktree could not be created');
      }),
    });
    const handlers = renderStep();
    fireEvent.change(field(), { target: { value: FIRST_TASK } });

    fireEvent.click(screen.getByRole('button', { name: /^start$/i }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('the worktree could not be created'),
    );
    expect(handlers.onStarted).not.toHaveBeenCalled();
    screen.getByRole('button', { name: /^retry/i });
    expect(field().value).toBe(FIRST_TASK);
  });

  it('skips with the one skip word and keeps what you wrote', () => {
    const handlers = renderStep();
    fireEvent.change(field(), { target: { value: 'Why does ledger-core retry twice?' } });

    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

    expect(handlers.onSkip).toHaveBeenCalledOnce();
    expect(useAppStore.getState().sessionDrafts[ACME.id]?.workflowGoal).toBe(
      'Why does ledger-core retry twice?',
    );
  });

  it('points at Tools while no task source is connected', () => {
    const handlers = renderStep();

    expect(screen.queryByRole('list', { name: 'Issues' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Connect Linear or Jira' }));

    expect(handlers.onOpenTools).toHaveBeenCalledOnce();
  });
});

describe('FirstSessionStep with a task source and open issues', () => {
  beforeEach(() => {
    connectLinear();
  });

  it('lists the issues above the same field without picking one for you', async () => {
    renderStep();

    const first = await screen.findByRole('button', { name: /ACM-112/ });
    expect(first.getAttribute('aria-pressed')).toBe('false');
    expect(field().value).toBe('');
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('fills the goal in place when you pick an issue, without a second form', async () => {
    const { openSessionDraft } = stubStart();
    renderStep();

    fireEvent.click(await screen.findByRole('button', { name: /ACM-113/ }));

    expect(field().value).toContain('Refund totals drift on partial captures');
    expect(screen.getByRole('button', { name: /ACM-113/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(openSessionDraft).not.toHaveBeenCalled();
  });

  it('starts the Lead on the picked issue from the same step', async () => {
    const { session, spawnAgent, startSessionFromDraft, openSessionDraft } = stubStart();
    const handlers = renderStep();
    fireEvent.click(await screen.findByRole('button', { name: /ACM-112/ }));

    fireEvent.click(screen.getByRole('button', { name: /^start$/i }));

    await waitFor(() => expect(handlers.onStarted).toHaveBeenCalledOnce());
    expect(startSessionFromDraft).toHaveBeenCalledWith({
      workspaceId: ACME.id,
      start: expect.objectContaining({
        kind: 'task',
        candidates: [expect.objectContaining({ identifier: 'ACM-112' })],
      }),
    });
    expect(spawnAgent).toHaveBeenCalledWith(
      session.id,
      expect.objectContaining({ kindOverride: 'auto' }),
    );
    expect(openSessionDraft).not.toHaveBeenCalled();
  });

  it('keeps the text you typed and still links the issue you pick', async () => {
    renderStep();
    await screen.findByRole('button', { name: /ACM-112/ });
    fireEvent.change(field(), { target: { value: 'Why does ledger-core retry twice?' } });

    fireEvent.click(screen.getByRole('button', { name: /ACM-113/ }));

    expect(field().value).toBe('Why does ledger-core retry twice?');
    expect(screen.getByRole('button', { name: /ACM-113/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(useAppStore.getState().sessionDrafts[ACME.id]?.pickedIssues).toHaveLength(1);
  });

  it('swaps the goal between picked issues while it is still the issue goal', async () => {
    renderStep();

    fireEvent.click(await screen.findByRole('button', { name: /ACM-112/ }));
    fireEvent.click(screen.getByRole('button', { name: /ACM-113/ }));

    expect(field().value).toContain('Refund totals drift on partial captures');
  });

  it('drops the picked issue and its goal when you press it again', async () => {
    renderStep();

    fireEvent.click(await screen.findByRole('button', { name: /ACM-113/ }));
    fireEvent.click(screen.getByRole('button', { name: /ACM-113/ }));

    expect(field().value).toBe('');
    expect(screen.getByRole('button', { name: /ACM-113/ }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    expect(useAppStore.getState().sessionDrafts[ACME.id]?.pickedIssues).toEqual([]);
  });

  it('keeps your own text when you drop the picked issue', async () => {
    renderStep();

    fireEvent.click(await screen.findByRole('button', { name: /ACM-113/ }));
    fireEvent.change(field(), { target: { value: 'Why does ledger-core retry twice?' } });
    fireEvent.click(screen.getByRole('button', { name: /ACM-113/ }));

    expect(field().value).toBe('Why does ledger-core retry twice?');
    expect(useAppStore.getState().sessionDrafts[ACME.id]?.pickedIssues).toEqual([]);
  });

  it('keeps what you wrote when you pick nothing', async () => {
    renderStep();
    await screen.findByRole('button', { name: /ACM-112/ });

    fireEvent.change(field(), { target: { value: 'Why does ledger-core retry twice?' } });
    await act(async () => undefined);

    expect(field().value).toBe('Why does ledger-core retry twice?');
  });
});

describe('FirstSessionStep when the issues do not load', () => {
  it('says why and points at Tools, and the field still works', async () => {
    stubStoryInvoke({
      linear_fetch_assigned_issues: () => {
        throw new Error('Linear is not reachable');
      },
    });
    connectLinear();
    const handlers = renderStep();

    await screen.findByText(/Couldn't load your issues/);
    screen.getByText(/Linear is not reachable/);
    fireEvent.click(screen.getByRole('button', { name: 'Open Tools' }));

    expect(handlers.onOpenTools).toHaveBeenCalledOnce();
    fireEvent.change(field(), { target: { value: FIRST_TASK } });
    expect(field().value).toBe(FIRST_TASK);
  });
});

describe('FirstSessionStep with a task source and no open issue', () => {
  it('shows only the field', async () => {
    const issuesRead = vi.fn(() => []);
    stubStoryInvoke({ linear_fetch_assigned_issues: issuesRead });
    connectLinear();
    renderStep();

    await waitFor(() => expect(issuesRead).toHaveBeenCalled());
    await act(async () => undefined);
    expect(screen.queryByRole('list', { name: 'Issues' })).toBeNull();
    expect(field().value).toBe('');
  });
});
