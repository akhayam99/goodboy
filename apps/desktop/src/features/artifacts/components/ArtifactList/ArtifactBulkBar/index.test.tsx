// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../chat/turn', async () =>
  (await import('../../../../../store/storyHarness')).turnModuleMock(),
);
vi.mock('../../../../permissions/permissions', async () =>
  (await import('../../../../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../../providers/providers', async () =>
  (await import('../../../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../../providers/routing', async () =>
  (await import('../../../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../../budget/budget', async () =>
  (await import('../../../../../store/storyHarness')).budgetModuleMock(),
);
vi.mock('../../../../workflows/workflows', async () =>
  (await import('../../../../../store/storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../../worktree/worktree', async () =>
  (await import('../../../../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../../../shared/lib/repo', async () =>
  (await import('../../../../../store/storyHarness')).repoModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertArtifact, insertSession, insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type ArtifactId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../../actions/components/ObjectMenuProvider';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ArtifactStudio } from '../../ArtifactStudio';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION_ID = brandId<SessionId>({ value: 'session-payments' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-planner' });
const FIRST = brandId<ArtifactId>({ value: 'artifact-first' });
const SECOND = brandId<ArtifactId>({ value: 'artifact-second' });
const THIRD = brandId<ArtifactId>({ value: 'artifact-third' });

const TITLES = {
  [FIRST]: 'Q3 reconciliation drift, Northwind export',
  [SECOND]: 'Payout timing summary',
  [THIRD]: 'Refund approvals in payments-api',
} as const;

const titleOf = ({ id }: { readonly id: ArtifactId }): string => TITLES[id] ?? '';

const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' });
const session = aSession({
  id: SESSION_ID,
  workspaceId: WORKSPACE_ID,
  goal: 'Fix duplicate credit',
});

let useAppStore: StoryStore;

const seedReport = async ({ id, title }: { readonly id: ArtifactId; readonly title: string }) =>
  insertArtifact({
    db: storySqlite(),
    input: {
      id,
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      kind: 'report',
      schemaVersion: 1,
      title,
      sourceFormat: 'markdown',
      sourceText: '## Summary',
      metadata: { reportType: 'session-summary' },
    },
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ artifact_mirror_remove: true });
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace });
  await insertSession(db, session);
  await db.execute(
    "INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, 0, 'Planner', 'completed')",
    [AGENT_ID, SESSION_ID],
  );
  await seedReport({ id: FIRST, title: titleOf({ id: FIRST }) });
  await seedReport({ id: SECOND, title: titleOf({ id: SECOND }) });
  await seedReport({ id: THIRD, title: titleOf({ id: THIRD }) });
  useAppStore.setState({
    workspaces: [workspace],
    sessions: [session],
    currentSessionId: SESSION_ID,
  });
  await useAppStore.getState().loadSessionArtifacts(SESSION_ID);
  await useAppStore.getState().loadSessionPlans(SESSION_ID);
});

afterEach(cleanup);

const mountList = () =>
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <ArtifactStudio sessionId={SESSION_ID} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );

const boxOf = (id: ArtifactId) => screen.getByRole('checkbox', { name: `Select ${TITLES[id]}` });

const statusOf = (id: ArtifactId): string | undefined =>
  useAppStore.getState().sessionArtifacts[SESSION_ID]?.find((artifact) => artifact.id === id)
    ?.status;

describe('artifact bulk bar', () => {
  it('selects two artifacts, deletes them together and undoes the whole group', async () => {
    mountList();
    await waitFor(() => expect(screen.queryAllByRole('checkbox')).toHaveLength(3));

    fireEvent.click(boxOf(FIRST));
    fireEvent.click(boxOf(THIRD));
    expect(screen.getByText('2 selected')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Delete selected artifacts' }));
    await waitFor(() => expect(statusOf(FIRST)).toBe('discarded'));
    expect(statusOf(THIRD)).toBe('discarded');
    expect(statusOf(SECOND)).not.toBe('discarded');
    await waitFor(() => expect(screen.queryByText('2 selected')).toBeNull());

    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });

    await waitFor(() => expect(statusOf(FIRST)).not.toBe('discarded'));
    expect(statusOf(THIRD)).not.toBe('discarded');
  });

  it('selects a range with shift, and clears with Escape', async () => {
    mountList();
    await waitFor(() => expect(screen.queryAllByRole('checkbox')).toHaveLength(3));

    const boxes = screen.getAllByRole('checkbox');
    const top = boxes[0];
    const bottom = boxes[2];
    if (top === undefined || bottom === undefined) {
      throw new Error('the list shows three rows');
    }
    fireEvent.click(top);
    expect(screen.getByText('1 selected')).not.toBeNull();
    fireEvent.click(bottom, { shiftKey: true });
    expect(screen.getByText('3 selected')).not.toBeNull();

    fireEvent.keyDown(screen.getByTestId('artifact-list'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByText('3 selected')).toBeNull());
  });

  it('turns a plain click into a toggle while something is selected', async () => {
    mountList();
    await waitFor(() => expect(screen.queryAllByRole('checkbox')).toHaveLength(3));

    fireEvent.click(boxOf(FIRST));
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Report ${TITLES[SECOND]}`) }));

    expect(screen.getByText('2 selected')).not.toBeNull();
  });
});
