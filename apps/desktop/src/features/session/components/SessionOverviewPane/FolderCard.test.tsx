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
import { TEST_NOW, aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { FolderGitProbe } from '@goodboy/types';
import { testTurn } from '../../../file-versions/testing/testTurn';
import { IDLE_HOLD } from '../../testing/idleHold';
import { FolderCard } from './FolderCard';

const workspace = aWorkspace({ name: 'Acme notes', slug: 'acme-notes' });
const notes = aProject({
  workspaceId: workspace.id,
  name: 'acme-notes',
  rootPath: '/mock/home/Documents/acme-notes',
  kind: 'folder',
});
const session = aSession({ workspaceId: workspace.id, goal: 'Tighten the launch memo' });

let useAppStore: StoryStore;

type ProbeParams = {
  readonly state: FolderGitProbe['state'];
};

const probeOf = ({ state }: ProbeParams): FolderGitProbe => ({
  path: notes.rootPath,
  state,
  rootPath: notes.rootPath,
  branch: state === 'none' ? null : 'main',
  commitCount: state === 'tracked' ? 3 : 0,
  remoteUrl: null,
  hasRemoteBranch: false,
});

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    file_versions_folder_list_turns: [
      testTurn({
        runId: 'run-2',
        folderPath: notes.rootPath,
        changes: [{ relativePath: 'launch-memo.md' }, { relativePath: 'faq.md' }],
      }),
      testTurn({
        runId: 'run-1',
        folderPath: notes.rootPath,
        changes: [{ relativePath: 'launch-memo.md' }],
      }),
    ],
  });
  useAppStore.setState({
    workspaces: [workspace],
    projects: [notes],
    sessions: [session],
    sessionProjectMounts: { [session.id]: [] },
    folderPurpose: { [notes.id]: 'documents' },
  });
});

afterEach(cleanup);

describe('FolderCard', () => {
  it('counts the changes of the session and keeps quiet about the rest', async () => {
    render(<FolderCard sessionId={session.id} hold={IDLE_HOLD} />);

    const card = within(screen.getByRole('region', { name: 'acme-notes, where agents write' }));
    expect(await card.findByText('2 files over 2 replies')).toBeDefined();
    expect(card.queryByText(/Agents write in the folder itself/)).toBeNull();
    card.getByText(notes.rootPath);
    card.getByRole('button', { name: 'Open in Changes' });
    card.getByRole('button', { name: 'Open folder acme-notes' });
    expect(screen.queryByRole('button', { name: 'Mount a project' })).toBeNull();
    screen.getByRole('button', { name: 'Add project' });
  });

  it('keeps its counts when the folder was renamed by case on windows', async () => {
    stubStoryInvoke({
      file_versions_folder_list_turns: [
        testTurn({
          runId: 'run-1',
          folderPath: 'C:\\Work\\acme-notes',
          changes: [{ relativePath: 'launch-memo.md' }],
        }),
      ],
    });
    useAppStore.setState({ projects: [{ ...notes, rootPath: 'C:\\Work\\Acme-Notes' }] });
    render(<FolderCard sessionId={session.id} hold={IDLE_HOLD} />);

    expect(await screen.findByText('1 file over 1 reply')).toBeDefined();
  });

  it('says how agents write until the first change', async () => {
    stubStoryInvoke({ file_versions_folder_list_turns: [] });
    render(<FolderCard sessionId={session.id} hold={IDLE_HOLD} />);

    expect(await screen.findByText('No changes yet')).toBeDefined();
    screen.getByText(
      'Agents write in the folder itself, one session at a time. Files are saved before each reply, so any turn can be restored. Word, PDF, Pages, Keynote, Numbers and Excel files are read only.',
    );
  });

  it('shows the branch and offers git, then Publish, then Work on branches', async () => {
    useAppStore.setState({ folderPurpose: { [notes.id]: 'code' } });
    const { rerender } = render(<FolderCard sessionId={session.id} hold={IDLE_HOLD} />);
    const menuOf = async (): Promise<ReadonlyArray<string | null>> => {
      fireEvent.click(screen.getByRole('button', { name: 'More for acme-notes' }));
      const items = await screen.findAllByRole('menuitem');
      const labels = items.map((item) => item.textContent);
      fireEvent.click(screen.getByRole('button', { name: 'More for acme-notes' }));
      return labels;
    };
    screen.getByRole('button', { name: 'Open folder acme-notes' });

    act(() => useAppStore.setState({ folderGit: { [notes.id]: probeOf({ state: 'none' }) } }));
    rerender(<FolderCard sessionId={session.id} hold={IDLE_HOLD} />);
    expect(await menuOf()).toEqual(['Open folder', 'Track with git', 'Publish']);
    expect(screen.queryAllByText('main')).toHaveLength(0);

    act(() => useAppStore.setState({ folderGit: { [notes.id]: probeOf({ state: 'tracked' }) } }));
    expect(await menuOf()).toEqual(['Open folder', 'Publish']);
    expect(screen.getAllByText('main').length).toBeGreaterThan(0);

    act(() =>
      useAppStore.setState({
        folderGit: { [notes.id]: { ...probeOf({ state: 'tracked' }), hasRemoteBranch: true } },
      }),
    );
    expect(await menuOf()).toEqual(['Open folder', 'Work on branches']);
  });

  it('says a folder is missing, moves to the chosen one and takes it back', async () => {
    const moved = '/mock/home/Documents/moved-notes';
    useAppStore.setState({
      folderPresence: { [notes.id]: 'missing' },
      chooseProjectFolder: async ({ projectId }) => {
        useAppStore.setState({
          projects: [{ ...notes, rootPath: moved }],
          folderPresence: { [notes.id]: 'present' },
          projectRelocationPhase: 'success',
          projectRelocationCompleted: [
            {
              relocationId: 'relocation-1',
              projectId,
              fromRoot: notes.rootPath,
              toRoot: moved,
              restoredSessionFolders: 0,
              repairedGitLinks: true,
              repairError: null,
              isUndone: false,
            },
          ],
        });
        return 'moved';
      },
      undoRelocation: async () => {
        useAppStore.setState({ projects: [notes], projectRelocationCompleted: [] });
      },
    });
    render(<FolderCard sessionId={session.id} hold={IDLE_HOLD} />);

    screen.getByText('Folder missing');
    expect(screen.queryByRole('button', { name: 'Open in Changes' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Choose folder' }));

    expect(await screen.findByText(moved)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Undo move' }));

    expect(await screen.findByText(notes.rootPath)).toBeDefined();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo move' })).toBeNull());
  });

  it('keeps Choose folder and says why when the move was refused', async () => {
    useAppStore.setState({
      folderPresence: { [notes.id]: 'missing' },
      chooseProjectFolder: async () => {
        throw new Error('An agent is working in this folder.');
      },
    });
    render(<FolderCard sessionId={session.id} hold={IDLE_HOLD} />);

    fireEvent.click(screen.getByRole('button', { name: 'Choose folder' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'An agent is working in this folder.',
    );
    screen.getByRole('button', { name: 'Choose folder' });
  });

  it('gives each of many folders its own row and its own count', async () => {
    const drafts = aProject({
      workspaceId: workspace.id,
      name: 'harborline-drafts',
      rootPath: '/mock/home/Documents/harborline-drafts',
      kind: 'folder',
    });
    useAppStore.setState({ projects: [notes, drafts] });
    render(<FolderCard sessionId={session.id} hold={IDLE_HOLD} />);

    const first = within(screen.getByRole('region', { name: 'acme-notes, where agents write' }));
    const second = within(
      screen.getByRole('region', { name: 'harborline-drafts, where agents write' }),
    );
    expect(await first.findByText('2 files over 2 replies')).toBeDefined();
    second.getByText('No changes yet');
  });

  it('asks about a repository above the folder where the user looks, and Keep only this folder answers it', async () => {
    useAppStore.setState({
      folderGitNotice: {
        [notes.id]: { rootPath: '/mock/home/Documents' },
      },
      keepFolderInPlace: async ({ projectId }) => {
        useAppStore.setState((state) => {
          const rest = { ...state.folderGitNotice };
          delete rest[projectId];
          return { folderGitNotice: rest };
        });
      },
    });
    render(<FolderCard sessionId={session.id} hold={IDLE_HOLD} />);

    const card = within(screen.getByRole('region', { name: 'acme-notes, where agents write' }));
    card.getByText('acme-notes is inside a git repository.');
    fireEvent.click(card.getByRole('button', { name: 'Keep only this folder' }));

    await waitFor(() =>
      expect(card.queryByText('acme-notes is inside a git repository.')).toBeNull(),
    );
  });

  it('stays out of a session that works on a branch', () => {
    useAppStore.setState({ projects: [] });

    const { container } = render(<FolderCard sessionId={session.id} hold={IDLE_HOLD} />);

    expect(container.textContent).toBe('');
  });
});
