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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { pressShortcut } from '../../../../__tests__/helpers/pressKey';
import { useAppShortcuts } from '../../../../app/hooks/useAppShortcuts';
import { LevelSetting } from './index';
import { LEVEL_COPY, LEVEL_TITLE } from '../levelCopy';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const session = aSession({ workspaceId: workspace.id, goal: 'Retry failed ledger-core payouts' });

let useAppStore: StoryStore;

type StoryState = ReturnType<StoryStore['getState']>;

const Harness = () => {
  useAppShortcuts({
    armDeleteConfirm: () => undefined,
    openPalette: () => undefined,
    openSettings: () => undefined,
    openNewChat: () => undefined,
    openShortcutHelp: () => undefined,
  });
  return <LevelSetting sessionId={session.id} workspaceId={workspace.id} />;
};

type NoticeParams = {
  readonly isFourOffered: boolean;
};

const storeNotice = ({ isFourOffered }: NoticeParams) =>
  useAppStore.setState((state) => ({
    workspaceValues: {
      ...state.workspaceValues,
      [workspace.id]: {
        ...state.workspaceValues[workspace.id],
        'auto.levelNotice': JSON.stringify({
          level: 3,
          isFourOffered,
          stricter: ['dependencies', 'protectedFiles'],
        }),
      },
    },
  }));

const noticeOf = () => screen.queryByRole('region', { name: 'What the update changed' });

const menu = () => within(screen.getByRole('dialog', { name: `${LEVEL_TITLE} level` }));

const openMenu = () =>
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${LEVEL_TITLE} level`) }));

const savedNotices = vi.fn<StoryState['saveWorkspaceValue']>(async () => undefined);
const stopsWrites = vi.fn<StoryState['changeStopsLevel']>(async () => undefined);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  savedNotices.mockClear();
  stopsWrites.mockClear();
  stubStoryInvoke({ db_select: [] });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    sessions: [session],
    currentSessionId: session.id,
    loadWorkspaceValue: vi.fn(async (): Promise<string | null> => null),
    saveWorkspaceValue: savedNotices,
    changeStopsLevel: stopsWrites,
  });
});

afterEach(cleanup);

const storePullRequestFrom = ({ from }: { readonly from: string }) =>
  useAppStore.setState((state) => ({
    workspaceValues: {
      ...state.workspaceValues,
      [workspace.id]: { ...state.workspaceValues[workspace.id], 'reach.pullRequest': from },
    },
  }));

const pullRequestLine = () => document.querySelector('[data-level-pull-request]')?.textContent;

describe('the level chip on the Lead', () => {
  it('says per level whether the Lead opens a pull request, from the workspace setting', async () => {
    render(<Harness />);
    openMenu();

    await waitFor(() => expect(pullRequestLine()).toBe('Opens a pull request by itself.'));
    fireEvent.mouseEnter(menu().getByText(LEVEL_COPY[2].name).closest('li') ?? document.body);
    expect(pullRequestLine()).toBe('Asks before it opens a pull request.');
    fireEvent.mouseEnter(menu().getByText(LEVEL_COPY[5].name).closest('li') ?? document.body);
    expect(pullRequestLine()).toBe('Opens a pull request by itself.');
  });

  it('asks at every level when the setting is Never, ask me', async () => {
    storePullRequestFrom({ from: '"never"' });
    render(<Harness />);
    openMenu();

    await waitFor(() => expect(pullRequestLine()).toBe('Asks before it opens a pull request.'));
    fireEvent.mouseEnter(menu().getByText(LEVEL_COPY[5].name).closest('li') ?? document.body);
    expect(pullRequestLine()).toBe('Asks before it opens a pull request.');
  });

  it('opens on the permissions shortcut and shows the help of the level it holds', async () => {
    render(<Harness />);

    act(() => {
      pressShortcut({ id: 'session.permissions' });
    });

    await waitFor(() => menu().getByText(LEVEL_COPY[3].help));
    menu().getByText(
      'This goal reaches a pull request. If the goal or the workflow asks for a merge, the run asks you first.',
    );
    expect(menu().queryByRole('checkbox')).toBeNull();
  });

  it('makes the level of this session the default of the workspace', async () => {
    useAppStore.setState((state) => ({
      workspaceValues: {
        ...state.workspaceValues,
        [workspace.id]: {
          'auto.level': JSON.stringify({ defaultLevel: 3, sessions: { [session.id]: 2 } }),
        },
      },
    }));
    render(<Harness />);
    openMenu();

    await act(async () => {
      fireEvent.click(
        menu().getByRole('button', { name: 'Make level 2 the default in Harborline' }),
      );
    });

    expect(stopsWrites).toHaveBeenCalledWith({ workspaceId: workspace.id, level: 2 });
  });

  it('offers no default while the session follows the workspace', () => {
    render(<Harness />);
    openMenu();

    expect(menu().queryByRole('button', { name: /the default in/ })).toBeNull();
  });

  it('lists what the update changed once, and hides the note on request', async () => {
    storeNotice({ isFourOffered: false });
    render(<Harness />);
    openMenu();

    const notice = within(noticeOf() ?? document.body);
    notice.getByText('Dependencies now ask.');
    notice.getByText('Protected files now ask.');
    expect(notice.queryByRole('button', { name: 'Use level 4' })).toBeNull();
    fireEvent.click(notice.getByRole('button', { name: 'Hide this note' }));

    await waitFor(() =>
      expect(savedNotices).toHaveBeenCalledWith({
        workspaceId: workspace.id,
        key: 'auto.levelNotice',
        value: null,
      }),
    );
  });

  it('offers level 4 to a workspace that ran on its own, then hides the note', async () => {
    storeNotice({ isFourOffered: true });
    render(<Harness />);
    openMenu();

    fireEvent.click(
      within(noticeOf() ?? document.body).getByRole('button', { name: 'Use level 4' }),
    );

    await waitFor(() => expect(savedNotices).toHaveBeenCalledTimes(1));
    expect(stopsWrites).toHaveBeenCalledWith({ workspaceId: workspace.id, level: 4 });
  });

  it('keeps the note and reports why when the level write fails', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    storeNotice({ isFourOffered: true });
    stopsWrites.mockRejectedValueOnce(new Error('database is locked'));
    render(<Harness />);
    openMenu();

    const notice = within(noticeOf() ?? document.body);
    fireEvent.click(notice.getByRole('button', { name: 'Use level 4' }));

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't save the update note" }),
      ),
    );
    expect(savedNotices).not.toHaveBeenCalled();
    expect(noticeOf()).not.toBeNull();
  });
});
