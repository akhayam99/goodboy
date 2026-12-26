// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId, type MountId, type SessionId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { raiseWorktreeFilesChanged } from '../../../../shared/lib/worktreeFiles/raiseWorktreeFilesChanged';
import type { UncommittedFile } from '../../../worktree/uncommittedFiles';
import type { CommitMountResult } from '../../../../store/slices/folder-writes/types';
import { CommitPanel } from '.';

const sessionId = brandId<SessionId>({ value: 'session' });
const mountId = brandId<MountId>({ value: 'mount-payments' });
const WORKTREE = '/repo/payments-api';

const fileOf = (path: string, content: string | null = '100644:a1'): UncommittedFile => ({
  path,
  isUntracked: false,
  content,
});

const LEDGER = fileOf('src/ledger.ts');
const LOCK = fileOf('pnpm-lock.yaml');

let useAppStore: StoryStore;
let listed: ReadonlyArray<UncommittedFile> = [];
const commit = vi.fn(async (): Promise<CommitMountResult> => ({ kind: 'committed' }));

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  listed = [LEDGER, LOCK];
  commit.mockClear();
  commit.mockResolvedValue({ kind: 'committed' });
  stubStoryInvoke({
    worktree_uncommitted_files: () => ({
      branch: 'hl/retry-cap',
      head: '7c41e0a',
      files: listed,
      isMidOperation: false,
    }),
  });
  useAppStore.setState({
    commitPanelMountId: mountId,
    sessionPhaseRuns: { [sessionId]: [] },
    commitMountFiles: commit,
  });
});

afterEach(cleanup);

const draw = async (): Promise<void> => {
  render(<CommitPanel sessionId={sessionId} mountId={mountId} worktreePath={WORKTREE} />);
  await screen.findByRole('checkbox', { name: /pnpm-lock/ });
};

const commitButton = (): HTMLButtonElement =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Commit' });

const write = (text: string): void => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Commit message' }), {
    target: { value: text },
  });
};

const isTicked = (name: RegExp): boolean =>
  screen.getByRole<HTMLInputElement>('checkbox', { name }).checked;

describe('CommitPanel', () => {
  it('names the branch, waits for a message and commits only the ticked files', async () => {
    await draw();
    screen.getByText('On hl/retry-cap');
    expect(commitButton().disabled).toBe(true);

    write('Round each row');
    fireEvent.click(screen.getByRole('checkbox', { name: /pnpm-lock/ }));
    fireEvent.click(commitButton());

    await waitFor(() => expect(commit).toHaveBeenCalledTimes(1));
    expect(commit).toHaveBeenCalledWith({
      sessionId,
      mountId,
      worktreePath: WORKTREE,
      branch: 'hl/retry-cap',
      head: '7c41e0a',
      files: [LEDGER],
      message: 'Round each row',
    });
  });

  it('commits nothing with no file ticked', async () => {
    await draw();
    write('Round each row');
    fireEvent.click(screen.getByRole('checkbox', { name: 'All 2 files' }));

    expect(commitButton().disabled).toBe(true);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', metaKey: true });
    expect(commit).not.toHaveBeenCalled();
  });

  it('writes the message when every ticked file came back from the base', async () => {
    useAppStore.setState({
      mountRestoredFiles: {
        [mountId]: [{ path: LOCK.path, base: 'main', content: LOCK.content }],
      },
    });
    await draw();
    screen.getByText('back to the version of main');
    expect(commitButton().disabled).toBe(true);

    fireEvent.click(screen.getByRole('checkbox', { name: /ledger/ }));

    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe(
      'Restore pnpm-lock.yaml from main',
    );
    expect(commitButton().disabled).toBe(false);
  });

  it('brings a file that changed later in without a tick', async () => {
    await draw();
    listed = [LEDGER, LOCK, fileOf('src/refund.ts')];
    act(() => raiseWorktreeFilesChanged({ worktreePaths: [WORKTREE] }));

    await screen.findByText('changed after you opened this');
    expect(isTicked(/refund/)).toBe(false);
    expect(isTicked(/ledger/)).toBe(true);
  });

  it('reads the list again and says so when a file changed at the moment of the commit', async () => {
    commit.mockResolvedValue({ kind: 'changed', paths: [LEDGER.path] });
    await draw();
    write('Round each row');
    fireEvent.click(commitButton());

    expect((await screen.findByRole('alert')).textContent).toContain('Nothing was committed');
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe('Round each row');
  });

  it('shows what the hook said, keeps the message and offers Retry and an agent', async () => {
    commit.mockResolvedValue({ kind: 'refused', output: 'lint: 2 problems' });
    const fix = vi.fn(async () => undefined);
    useAppStore.setState({ fixCommitWithAgent: fix });
    await draw();
    write('Round each row');
    fireEvent.click(commitButton());

    expect((await screen.findByRole('alert')).textContent).toContain('lint: 2 problems');
    screen.getByRole('button', { name: 'Retry' });
    fireEvent.click(screen.getByRole('button', { name: 'Fix with an agent' }));
    await waitFor(() =>
      expect(fix).toHaveBeenCalledWith({ sessionId, mountId, output: 'lint: 2 problems' }),
    );
  });

  it('names the agent that writes in the folder and does not commit', async () => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [sessionId]: [
          anAgent({
            id: brandId<AgentId>({ value: 'agent-1' }),
            sessionId,
            name: 'The Implementer',
            kind: 'implementer',
            status: 'running',
          }),
        ],
      },
      sessionProjectMounts: {},
    });
    useAppStore.setState((state) => ({
      sessionPhaseRuns: {
        [sessionId]: (state.sessionPhaseRuns[sessionId] ?? []).map((agent) => ({
          ...agent,
          mountId,
        })),
      },
    }));
    const cancelCurrentTurn = vi.fn(async () => undefined);
    useAppStore.setState({ cancelCurrentTurn });
    await draw();
    write('Round each row');

    expect(screen.getByRole('alert').textContent).toContain(
      'The Implementer works in this folder. Stop it or wait.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Stop The Implementer' }));
    expect(cancelCurrentTurn).toHaveBeenCalledWith(sessionId, 'agent-1', 'user');
    expect(commitButton().disabled).toBe(true);
  });

  it('keeps your words and your ticks when the page draws it again', async () => {
    await draw();
    write('Round each row');
    fireEvent.click(screen.getByRole('checkbox', { name: /pnpm-lock/ }));
    cleanup();

    await draw();

    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe('Round each row');
    expect(isTicked(/pnpm-lock/)).toBe(false);
    expect(isTicked(/ledger/)).toBe(true);
  });

  it('starts empty the next time you open it', async () => {
    await draw();
    write('Round each row');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    cleanup();
    useAppStore.getState().openCommitPanel({ mountId });

    await draw();

    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe('');
  });

  it('closes with Esc and with Cancel', async () => {
    await draw();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useAppStore.getState().commitPanelMountId).toBeNull();

    useAppStore.setState({ commitPanelMountId: mountId });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(useAppStore.getState().commitPanelMountId).toBeNull();
  });
});
