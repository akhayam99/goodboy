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
import { getWorkspaceValue } from '@goodboy/db';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../../store/storyHarness';
import { MergeReachSection } from './MergeReachSection';

const WORKSPACE = aWorkspace({ name: 'Harborline' });

type SaveParams = Parameters<ReturnType<StoryStore['getState']>['saveWorkspaceValue']>[0];

type Call = {
  readonly params: SaveParams;
  readonly answer: (params: { readonly isOk: boolean }) => Promise<void>;
};

let useAppStore: StoryStore;
let calls: Array<Call> = [];

const holdSaves = () => {
  const real = useAppStore.getState().saveWorkspaceValue;
  useAppStore.setState({
    saveWorkspaceValue: (params: SaveParams) =>
      new Promise<void>((resolve, reject) => {
        calls.push({
          params,
          answer: async ({ isOk }) => {
            if (!isOk) {
              reject(new Error('disk is offline'));
              return;
            }
            await real(params);
            resolve();
          },
        });
      }),
  });
};

type AnswerParams = {
  readonly index: number;
  readonly isOk: boolean;
};

const answer = async ({ index, isOk }: AnswerParams) => {
  await waitFor(() => expect(calls.length).toBeGreaterThan(index));
  await act(async () => {
    await calls[index]?.answer({ isOk });
  });
};

const choice = (name: RegExp) => screen.getByRole('tab', { name });

const stored = () =>
  getWorkspaceValue({ db: storySqlite(), workspaceId: WORKSPACE.id, key: 'reach.merging' });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  calls = [];
  await resetStoryStore();
  await openStorySqlite();
  await storySqlite().execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [WORKSPACE.id, 'Harborline', 'harborline', 1, 1],
  );
  useAppStore.setState({ workspaces: [WORKSPACE] });
});

afterEach(cleanup);

describe('what a goal may reach', () => {
  it('starts on the goal or the workflow, and says what Harborline will do', () => {
    render(<MergeReachSection workspaceId={WORKSPACE.id} />);

    expect(choice(/^When the goal or the workflow says so/).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(
      screen.getByText(
        'In Harborline: A pull request merges only when the goal or the workflow says so; otherwise you merge it. A run never releases or deploys on its own.',
      ),
    ).toBeDefined();
    expect(screen.queryByRole('tablist', { name: 'Merge method' })).toBeNull();
  });

  it('saves each choice at once, with the merge method of Merge when green', async () => {
    render(<MergeReachSection workspaceId={WORKSPACE.id} />);

    fireEvent.click(choice(/^Merge when green/));
    await waitFor(async () =>
      expect(JSON.parse((await stored()) ?? '{}')).toEqual({ merging: 'green', method: 'squash' }),
    );
    expect(screen.getByText(/merges by itself once reviews and checks pass/)).toBeDefined();

    fireEvent.click(screen.getByRole('tab', { name: 'Rebase' }));
    await waitFor(async () =>
      expect(JSON.parse((await stored()) ?? '{}')).toEqual({ merging: 'green', method: 'rebase' }),
    );

    fireEvent.click(choice(/^Never merge/));
    await waitFor(async () =>
      expect(JSON.parse((await stored()) ?? '{}')).toEqual({ merging: 'never', method: 'rebase' }),
    );
    expect(screen.queryByRole('tablist', { name: 'Merge method' })).toBeNull();
  });

  it('puts the old choice back when the save fails, says why, and Retry saves it', async () => {
    holdSaves();
    render(<MergeReachSection workspaceId={WORKSPACE.id} />);

    fireEvent.click(choice(/^Never merge/));
    expect(choice(/^Never merge/).getAttribute('aria-selected')).toBe('true');
    await answer({ index: 0, isOk: false });

    expect(choice(/^When the goal or the workflow says so/).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByRole('alert').textContent).toContain(
      "Couldn't save. Still When the goal or the workflow says so.",
    );
    expect(await stored()).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await answer({ index: 1, isOk: true });

    expect(choice(/^Never merge/).getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(JSON.parse((await stored()) ?? '{}')).toEqual({ merging: 'never', method: 'squash' });
  });

  it('keeps only the latest pick when two saves race', async () => {
    holdSaves();
    render(<MergeReachSection workspaceId={WORKSPACE.id} />);

    fireEvent.click(choice(/^Never merge/));
    fireEvent.click(choice(/^Merge when green/));
    await answer({ index: 0, isOk: true });
    await answer({ index: 1, isOk: true });

    expect(choice(/^Merge when green/).getAttribute('aria-selected')).toBe('true');
    expect(JSON.parse((await stored()) ?? '{}')).toMatchObject({ merging: 'green' });
  });
});
