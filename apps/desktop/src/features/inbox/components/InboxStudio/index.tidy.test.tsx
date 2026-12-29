// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId } from '@goodboy/types';
import type {
  IntegrationBinding,
  IntegrationBindingId,
  IntegrationCredentialId,
  IsoDateTime,
  WorkspaceId,
} from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { STORAGE_PREFIXES } from '../../../../shared/lib/storage-keys';
import type { LinearIssue } from '../../../integrations/linear/client';
import { refetchInbox } from '../../refetchInbox';
import { InboxStudio } from './index';

const WORKSPACE = aWorkspace({
  id: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
  name: 'Harborline',
});
const DAY_MS = 86_400_000;
const STAMP = brandId<IsoDateTime>({ value: '2026-10-01T10:00:00.000Z' });

const LINEAR: IntegrationBinding = {
  id: brandId<IntegrationBindingId>({ value: 'binding-linear' }),
  workspaceId: WORKSPACE.id,
  projectId: null,
  credentialId: brandId<IntegrationCredentialId>({ value: 'credential-linear' }),
  provider: 'linear',
  config: { workspaceUrlKey: 'harborline', viewerUserId: 'u1', viewerName: 'Acme Ops' },
  createdAt: STAMP,
  updatedAt: STAMP,
};

type IssueParams = {
  readonly code: string;
  readonly days: number;
  readonly state?: LinearIssue['state'];
  readonly isMine?: boolean;
  readonly priority?: number;
};

const anIssue = ({
  code,
  days,
  state = { name: 'Todo', type: 'unstarted' },
  isMine = true,
  priority = 0,
}: IssueParams): LinearIssue => ({
  id: code.toLowerCase(),
  identifier: code,
  title: `Work on ${code}`,
  description: null,
  url: `https://example.invalid/${code}`,
  state,
  team: { key: 'HBL' },
  priority,
  assignee: isMine ? { name: 'Acme Ops' } : null,
  updatedAt: new Date(Date.now() - days * DAY_MS).toISOString(),
});

const STARTED = { name: 'In progress', type: 'started' };

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type ServeParams = {
  readonly issues: ReadonlyArray<LinearIssue>;
};

const serve = ({ issues }: ServeParams): void => {
  stubStoryInvoke({
    linear_fetch_assigned_issues: issues,
    linear_fetch_team_keys: ['HBL'],
    gh_run: { stdout: '', stderr: 'no repository', exitCode: 1 },
  });
};

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    workspaceIntegrations: { [WORKSPACE.id]: [LINEAR] },
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const shownCodes = (): ReadonlyArray<string> =>
  Array.from(document.querySelectorAll('[data-row-key]')).map((row) =>
    (row.getAttribute('data-row-key') ?? '').replace('linear:issue:', '').toUpperCase(),
  );

const headings = (): ReadonlyArray<string> =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

type OpenParams = ServeParams & {
  readonly first: string;
};

const openTasks = async ({ issues, first }: OpenParams): Promise<void> => {
  serve({ issues });
  render(<InboxStudio workspaceId={WORKSPACE.id} rootPath="/repo" onClose={vi.fn()} />);
  await waitFor(() => expect(shownCodes()[0]).toBe(first));
};

const refreshWith = async ({ issues }: ServeParams): Promise<void> => {
  serve({ issues });
  storySpies.tauriInvoke.mockClear();
  await act(async () => {
    refetchInbox({ workspaceId: WORKSPACE.id });
  });
  await waitFor(() =>
    expect(storySpies.tauriInvoke.mock.calls.map(([command]) => command)).toContain(
      'linear_fetch_assigned_issues',
    ),
  );
  await act(async () => {
    await Promise.resolve();
  });
};

const taskList = (): HTMLElement => screen.getByRole('list', { name: 'Task items' });

describe('Tasks, tidy', () => {
  it('opens on yours, then the others, each by step and then newest', async () => {
    await openTasks({
      first: 'HBL-3',
      issues: [
        anIssue({ code: 'HBL-1', days: 1 }),
        anIssue({ code: 'HBL-2', days: 2, state: { name: 'In review', type: 'started' } }),
        anIssue({ code: 'HBL-3', days: 9, state: STARTED }),
        anIssue({ code: 'HBL-4', days: 0, isMine: false }),
        anIssue({ code: 'HBL-5', days: 5, isMine: false, state: STARTED }),
      ],
    });

    expect(headings()).toEqual(['For you', 'Others in your projects']);
    expect(shownCodes()).toEqual(['HBL-3', 'HBL-2', 'HBL-1', 'HBL-5', 'HBL-4']);
  });

  it('keeps every row in its place while the pointer is on the list, and sorts when it leaves', async () => {
    await openTasks({
      first: 'HBL-1',
      issues: [anIssue({ code: 'HBL-1', days: 1 }), anIssue({ code: 'HBL-2', days: 2 })],
    });
    fireEvent.pointerEnter(taskList().parentElement ?? taskList());

    await refreshWith({
      issues: [
        anIssue({ code: 'HBL-1', days: 1 }),
        anIssue({ code: 'HBL-2', days: 0, state: STARTED }),
        anIssue({ code: 'HBL-3', days: 0.5, state: STARTED }),
      ],
    });
    await waitFor(() => expect(shownCodes()).toEqual(['HBL-1', 'HBL-2', 'HBL-3']));

    fireEvent.pointerLeave(taskList().parentElement ?? taskList());
    await waitFor(() => expect(shownCodes()).toEqual(['HBL-2', 'HBL-3', 'HBL-1']));
  });

  it('folds what did not change in 60 days into one closed line that counts its rows', async () => {
    await openTasks({
      first: 'HBL-1',
      issues: [
        anIssue({ code: 'HBL-1', days: 400, state: STARTED }),
        anIssue({ code: 'HBL-2', days: 90 }),
        anIssue({ code: 'HBL-3', days: 61, isMine: false }),
        anIssue({ code: 'HBL-4', days: 59 }),
      ],
    });
    expect(shownCodes()).toEqual(['HBL-1', 'HBL-4']);
    expect(headings()).toEqual(['For you', 'No change in 60 days']);

    fireEvent.click(screen.getByRole('button', { name: /^Show/ }));
    expect(shownCodes()).toEqual(['HBL-1', 'HBL-4', 'HBL-3', 'HBL-2']);

    fireEvent.click(screen.getByRole('button', { name: /^Hide/ }));
    expect(shownCodes()).toEqual(['HBL-1', 'HBL-4']);
  });

  it('draws the priority column only while a row has a priority', async () => {
    const columnsOf = (): ReadonlyArray<string | null> =>
      Array.from(document.querySelectorAll('[data-row-key="linear:issue:hbl-1"] > *')).map((cell) =>
        cell.getAttribute('data-list-grid-cell'),
      );
    await openTasks({ first: 'HBL-1', issues: [anIssue({ code: 'HBL-1', days: 1 })] });
    expect(columnsOf()).toEqual(['source', 'key', 'title', 'status', 'updated']);

    await refreshWith({ issues: [anIssue({ code: 'HBL-1', days: 1, priority: 2 })] });
    await waitFor(() =>
      expect(columnsOf()).toEqual(['source', 'key', 'title', 'status', 'priority', 'updated']),
    );

    await refreshWith({ issues: [anIssue({ code: 'HBL-1', days: 1 })] });
    await waitFor(() =>
      expect(columnsOf()).toEqual(['source', 'key', 'title', 'status', 'updated']),
    );
  });

  it('opens on the grouping a person chose in 0.70.0', async () => {
    localStorage.setItem(
      `${STORAGE_PREFIXES.taskListView}${WORKSPACE.id}`,
      JSON.stringify({ scope: 'all', groupBy: 'status' }),
    );
    await openTasks({ first: 'HBL-2', issues: [anIssue({ code: 'HBL-2', days: 200 })] });

    expect(headings()).toEqual(['Todo']);
  });
});
