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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { aWorkspace, TEST_NOW } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { SavedStepsList } from './index';

let useAppStore: StoryStore;

const HARBORLINE = aWorkspace({ name: 'Harborline', slug: 'harborline' });

type StepRow = {
  readonly id: string;
  readonly workspaceId: string;
  readonly role: string;
  readonly name: string;
  readonly promptPrefix: string;
  readonly providerDefault: string | null;
  readonly modelDefault: string | null;
  readonly effortDefault: string | null;
  readonly verbosityDefault: string | null;
  readonly expectedOutput: string | null;
  readonly baseStepId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};

type UpsertParams = {
  readonly input: Omit<StepRow, 'id' | 'createdAt' | 'updatedAt'> & { readonly id: string | null };
};

type DeleteParams = {
  readonly id: string;
};

let stepRows: ReadonlyArray<StepRow> = [];

const stubStepTable = () => {
  stepRows = [];
  stubStoryInvoke({
    step_def_list: () => stepRows,
    step_def_delete: ({ id }: DeleteParams) => {
      stepRows = stepRows.filter((row) => row.id !== id);
    },
    step_def_upsert: ({ input }: UpsertParams) => {
      const row: StepRow = {
        ...input,
        id: input.id ?? 'step-ledger-check',
        createdAt: TEST_NOW,
        updatedAt: TEST_NOW,
      };
      stepRows = [...stepRows.filter((existing) => existing.id !== row.id), row];
      return row;
    },
  });
};

const renderList = () =>
  render(
    <ToastProvider>
      <SavedStepsList workspaceId={HARBORLINE.id} connectedProviders={[]} />
    </ToastProvider>,
  );

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ workspaces: [HARBORLINE], currentWorkspaceId: HARBORLINE.id });
});

afterEach(cleanup);

describe('SavedStepsList', () => {
  it('says no steps are saved only once the library has loaded', () => {
    renderList();
    expect(screen.queryByText('No saved steps yet')).toBeNull();
    act(() => {
      useAppStore.setState({ stepLibrary: { [HARBORLINE.id]: [] } });
    });
    expect(screen.queryByText('No saved steps yet')).not.toBeNull();
  });

  it('removes a saved step and puts it back with the same id on undo', async () => {
    stubStepTable();
    await act(async () => {
      await useAppStore.getState().saveStepDef(
        {
          workspaceId: HARBORLINE.id,
          role: 'reviewer',
          name: 'Ledger check',
          promptPrefix: 'Check the ledger-core totals.',
        },
        HARBORLINE.id,
      );
    });
    renderList();

    fireEvent.click(screen.getByRole('button', { name: 'Open Ledger check' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Ledger check/ })).toBeNull());
    expect(stepRows).toEqual([]);

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Open Ledger check' })).not.toBeNull(),
    );
    expect(stepRows.map((row) => [row.id, row.name])).toEqual([
      ['step-ledger-check', 'Ledger check'],
    ]);
  });
});
