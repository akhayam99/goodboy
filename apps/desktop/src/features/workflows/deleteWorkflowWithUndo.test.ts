// @vitest-environment happy-dom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type Workflow,
  type WorkflowId,
  type WorkspaceId,
} from '@goodboy/types';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../store/storyHarness';
import { deleteWorkflowWithUndo } from './deleteWorkflowWithUndo';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const AT: IsoDateTime = JSON.parse('"2026-01-01T00:00:00.000Z"');
const WORKFLOW: Workflow = {
  id: brandId<WorkflowId>({ value: 'workflow-ledger-core' }),
  workspaceId: WORKSPACE_ID,
  name: 'Release ledger-core',
  description: '',
  steps: [],
  createdAt: AT,
  updatedAt: AT,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(() => {
  store.setState({ undoStack: [], undoNotices: [] });
});

describe('deleteWorkflowWithUndo', () => {
  it('deletes the workflow and restores its snapshot on undo', async () => {
    const deleteWorkflow = vi.fn(async () => undefined);
    const restoreWorkflowSnapshot = vi.fn(async () => true);

    await deleteWorkflowWithUndo({
      workflow: WORKFLOW,
      workspaceId: WORKSPACE_ID,
      showToast: vi.fn(),
      deleteWorkflow,
      restoreWorkflowSnapshot,
    });
    expect(deleteWorkflow).toHaveBeenCalledWith(WORKFLOW.id, WORKSPACE_ID);
    expect(restoreWorkflowSnapshot).not.toHaveBeenCalled();

    const wasUndone = await store.getState().undoLastOperation();

    expect(wasUndone).toBe(true);
    expect(restoreWorkflowSnapshot).toHaveBeenCalledWith({
      workspaceId: WORKSPACE_ID,
      snapshot: WORKFLOW,
    });
  });

  it('offers no undo when the delete failed', async () => {
    const restoreWorkflowSnapshot = vi.fn(async () => true);

    await expect(
      deleteWorkflowWithUndo({
        workflow: WORKFLOW,
        workspaceId: WORKSPACE_ID,
        showToast: vi.fn(),
        deleteWorkflow: vi.fn(async () => {
          throw new Error('Harborline database is locked');
        }),
        restoreWorkflowSnapshot,
      }),
    ).rejects.toThrow('Harborline database is locked');

    const wasUndone = await store.getState().undoLastOperation();

    expect(wasUndone).toBe(false);
    expect(restoreWorkflowSnapshot).not.toHaveBeenCalled();
  });
});
