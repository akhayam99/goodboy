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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SESSION } from '../../../../app/components/MockScene/scenes/resolveSeed';
import { PrPageScene } from '../../../../app/components/MockScene/scenes/u23/PrPageScene';
import {
  prPageGhStdout,
  prPageHandlers,
  type PrPageVariant,
} from '../../../../app/components/MockScene/scenes/u23/prPageSeed';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type StoreState = ReturnType<StoryStore['getState']>;

type AnswerParams = {
  readonly behind: number;
  readonly unpushed?: number;
};

const answerWith = ({ behind, unpushed = 0 }: AnswerParams): void => {
  const handlers = prPageHandlers({ behind, unpushed });
  stubStoryInvoke({
    monitor_watched_ports: [],
    monitor_snapshot: null,
    process_ledger_list: [],
    worktree_remote_url: 'https://github.com/harborline/payments-api.git',
    worktree_diff_files: [],
    worktree_changed_files: null,
    history_graph: null,
    history_plan_predict: null,
    ...handlers,
    gh_run: (args: unknown) => ({
      stdout: prPageGhStdout({ payload: args }),
      stderr: '',
      exitCode: 0,
    }),
  });
};

type Stubs = {
  readonly editPr: ReturnType<typeof vi.fn<StoreState['editPr']>>;
  readonly mergePr: ReturnType<typeof vi.fn<StoreState['mergePr']>>;
  readonly closePr: ReturnType<typeof vi.fn<StoreState['closePr']>>;
};

let stubs: Stubs;

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  answerWith({ behind: 0 });
  stubs = {
    editPr: vi.fn<StoreState['editPr']>(async () => undefined),
    mergePr: vi.fn<StoreState['mergePr']>(async () => undefined),
    closePr: vi.fn<StoreState['closePr']>(async () => undefined),
  };
});

afterEach(cleanup);

type ShowParams = {
  readonly variant: PrPageVariant;
};

const show = async ({ variant }: ShowParams) => {
  render(
    <ToastProvider>
      <PrPageScene variant={variant} />
    </ToastProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  act(() => {
    useAppStore.setState(stubs);
  });
};

const shownMountId = () => useAppStore.getState().sessionProjectMounts[SESSION.id]?.[0]?.mountId;

describe('the pull request writes through the real store', () => {
  it('merges with the method the person picked', async () => {
    await show({ variant: 'merge-methods' });

    const group = await screen.findByRole('group', { name: /Merge .* into main/ });
    const methods = within(group).getByRole('tablist', { name: 'Merge method' });
    fireEvent.click(within(methods).getByRole('tab', { name: /Rebase and merge/ }));
    fireEvent.click(within(group).getByRole('button', { name: 'Merge' }));

    await waitFor(() => expect(stubs.mergePr).toHaveBeenCalledTimes(1));
    expect(stubs.mergePr).toHaveBeenCalledWith(
      SESSION.id,
      318,
      'rebase',
      expect.objectContaining({ mountId: shownMountId() }),
    );
  });

  it('saves a new title through the host on Enter', async () => {
    await show({ variant: 'github' });

    const edit = document.querySelector('button[aria-keyshortcuts="E"]');
    expect(edit).not.toBeNull();
    if (edit !== null) {
      fireEvent.click(edit);
    }
    const title = await screen.findByRole('textbox', { name: 'Pull request title' });
    fireEvent.change(title, { target: { value: 'Key the guard on the event id' } });
    fireEvent.keyDown(title, { key: 'Enter' });

    await waitFor(() => expect(stubs.editPr).toHaveBeenCalledTimes(1));
    expect(stubs.editPr).toHaveBeenCalledWith(SESSION.id, 318, {
      title: 'Key the guard on the event id',
      isQuiet: true,
      mountId: shownMountId(),
    });
  });

  it('closes after the confirm and not before', async () => {
    await show({ variant: 'github' });

    fireEvent.click(await screen.findByRole('button', { name: 'Branch actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Close pull request/ }));
    expect(stubs.closePr).not.toHaveBeenCalled();

    const confirm = await screen.findByRole('group', { name: /Close #318 without merging/ });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Close pull request' }));

    await waitFor(() => expect(stubs.closePr).toHaveBeenCalledTimes(1));
    expect(stubs.closePr).toHaveBeenCalledWith(
      SESSION.id,
      318,
      expect.objectContaining({ mountId: shownMountId() }),
    );
  });

  it('leads with the push, then opens the merge again once the push went through', async () => {
    answerWith({ behind: 0, unpushed: 3 });
    await show({ variant: 'merge-methods' });
    const push = await waitFor(() => {
      const button = document.querySelector('[data-branch-primary="diff.push"]');
      if (button === null) {
        throw new Error('no Push in the header yet');
      }
      return button;
    });
    await waitFor(() =>
      expect(document.querySelector('[data-merge-box]')?.textContent).toContain(
        '3 commits are only on this Mac',
      ),
    );

    const pushBranch = vi.fn<StoreState['pushBranch']>(async () => ({ ok: true }));
    answerWith({ behind: 0 });
    act(() => {
      useAppStore.setState({ pushBranch });
    });
    fireEvent.click(push);

    await waitFor(() => expect(pushBranch).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(document.querySelector('[data-merge-box]')?.textContent).not.toContain(
        'only on this Mac',
      ),
    );
    expect(document.querySelector('[data-branch-primary="diff.push"]')).toBeNull();
  });

  it('creates the pull request from the branch on screen, not the one the session writes to', async () => {
    await show({ variant: 'rebasing' });
    const shown = useAppStore.getState().sessionProjectMounts[SESSION.id]?.[0];
    if (shown === undefined) {
      throw new Error('the scene seeds a mount');
    }
    const github = useAppStore.getState().mountGithub[shown.mountId];
    if (github === undefined) {
      throw new Error('the scene seeds the shown branch on GitHub');
    }
    const createPrForSession = vi.fn<StoreState['createPrForSession']>(async () => ({
      number: 319,
      url: null,
    }));
    act(() => {
      useAppStore.setState((state) => ({
        createPrForSession,
        mountGithub: { ...state.mountGithub, [shown.mountId]: { ...github, pr: null, prs: [] } },
      }));
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Create pull request' }));

    await waitFor(() => expect(createPrForSession).toHaveBeenCalledTimes(1));
    expect(createPrForSession).toHaveBeenCalledWith(
      expect.objectContaining({ mountId: shown.mountId }),
    );
  });
});
