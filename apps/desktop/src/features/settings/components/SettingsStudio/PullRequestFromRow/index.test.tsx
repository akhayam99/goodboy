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
import { getWorkspaceValue } from '@goodboy/db';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { PullRequestFromRow } from '.';

const WORKSPACE = aWorkspace({ name: 'Harborline' });

type SaveParams = Parameters<ReturnType<StoryStore['getState']>['saveWorkspaceValue']>[0];

let useAppStore: StoryStore;
let shouldFail: boolean;

const failOnce = () => {
  const real = useAppStore.getState().saveWorkspaceValue;
  useAppStore.setState({
    saveWorkspaceValue: async (params: SaveParams) => {
      if (shouldFail) {
        shouldFail = false;
        throw new Error('disk is offline');
      }
      await real(params);
    },
  });
};

const stored = () =>
  getWorkspaceValue({ db: storySqlite(), workspaceId: WORKSPACE.id, key: 'reach.pullRequest' });

const trigger = () => screen.getByRole('combobox', { name: 'Open pull requests by itself' });

const pick = async ({ name }: { readonly name: string }) => {
  fireEvent.click(trigger());
  fireEvent.click(screen.getByRole('option', { name }));
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  shouldFail = false;
  await resetStoryStore();
  await openStorySqlite();
  await storySqlite().execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [WORKSPACE.id, 'Harborline', 'harborline', 1, 1],
  );
  useAppStore.setState({ workspaces: [WORKSPACE] });
});

afterEach(cleanup);

describe('the setting for when the Lead opens a pull request', () => {
  it('starts at level 3 and explains that merging is set separately', () => {
    render(<PullRequestFromRow workspaceId={WORKSPACE.id} />);

    expect(trigger().textContent).toContain('From level 3');
    screen.getByText(
      'Under this level the Lead asks before it opens a pull request. Merging is set separately.',
    );
  });

  it('saves the pick at once', async () => {
    render(<PullRequestFromRow workspaceId={WORKSPACE.id} />);

    await pick({ name: 'Never, ask me' });

    await waitFor(async () => expect(JSON.parse((await stored()) ?? 'null')).toBe('never'));
    expect(trigger().textContent).toContain('Never, ask me');
  });

  it('keeps the old value and says why when the save fails, then Retry saves it', async () => {
    failOnce();
    shouldFail = true;
    render(<PullRequestFromRow workspaceId={WORKSPACE.id} />);

    await pick({ name: 'From level 1' });

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain("Couldn't save."));
    expect(trigger().textContent).toContain('From level 3');
    expect(await stored()).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    });

    await waitFor(async () => expect(JSON.parse((await stored()) ?? 'null')).toBe(1));
    expect(trigger().textContent).toContain('From level 1');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
