// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { AfterMergeRule } from '@goodboy/types';
import { aProject, aWorkspace, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { pickFromListbox } from '../../../../../test/pickFromListbox';
import { forgetRepoAutoDeleteCache } from '../../../../../store/slices/branch-cleanup/repoDeletesMergedBranches';
import { AfterMergeRow } from '.';

const LABEL = 'After the pull request merges';

const list = () => screen.getByRole('combobox', { name: LABEL });

const HARBORLINE = aWorkspace({ name: 'Harborline' });

const payments = aProject({ workspaceId: HARBORLINE.id, name: 'payments-api', kind: 'repo' });

const ledger = aProject({ workspaceId: HARBORLINE.id, name: 'ledger-core', kind: 'repo' });

let useAppStore: StoryStore;

type RuleParams = {
  readonly rule: AfterMergeRule;
};

const chose = ({ rule }: RuleParams): void =>
  useAppStore.setState({
    workspaceOverrides: { [HARBORLINE.id]: { ...EMPTY_OVERRIDES, afterMerge: rule } },
  });

const saved = () => useAppStore.getState().workspaceOverrides[HARBORLINE.id]?.afterMerge;

type DeletesParams = {
  readonly isOn: boolean;
};

const githubDeletes = ({ isOn }: DeletesParams): void =>
  stubStoryInvoke({
    patch_workspace_overrides: null,
    gh_run: { stdout: String(isOn), stderr: '', exitCode: 0 },
  });

const row = () => render(<AfterMergeRow workspaceId={HARBORLINE.id} />);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  forgetRepoAutoDeleteCache();
  githubDeletes({ isOn: false });
  useAppStore.setState({ workspaces: [HARBORLINE], projects: [payments] });
});

afterEach(cleanup);

describe('what is left after a merge', () => {
  it('deletes on this Mac for a workspace that never chose, and says what it spares', () => {
    row();

    expect(list().textContent).toContain('Delete on this Mac');
    screen.getByText(/^Never one with new commits/);
  });

  it('saves the rule you pick', async () => {
    chose({ rule: 'ask' });
    row();

    await pickFromListbox({ list: LABEL, option: 'Delete here and on origin' });

    await waitFor(() => expect(saved()).toBe('local-and-origin'));
  });

  it('turns off the origin choice when GitHub already deletes merged branches', async () => {
    githubDeletes({ isOn: true });
    row();

    await screen.findByText(/GitHub already deletes merged branches in payments-api/);
    fireEvent.click(list());
    const origin = await screen.findByRole('option', { name: /Delete here and on origin/ });
    expect(origin.getAttribute('aria-disabled')).toBe('true');
  });

  it('names every repository whose merged branches GitHub already deletes', async () => {
    useAppStore.setState({ projects: [payments, ledger] });
    githubDeletes({ isOn: true });
    row();

    await screen.findByText(/merged branches in payments-api and ledger-core/);
  });
});
