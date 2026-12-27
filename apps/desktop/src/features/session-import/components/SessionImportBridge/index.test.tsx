// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { requestSessionImport } from '../../requestSessionImport';
import { SessionImportBridge } from '.';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const OTHER_WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const project = aProject({
  workspaceId: WORKSPACE_ID,
  name: 'ledger-core',
  rootPath: '/work/ledger-core',
  kind: 'repo',
});
const session = aSession({ workspaceId: WORKSPACE_ID, goal: 'Fix duplicate credit' });

type LinesParams = {
  readonly cwd?: string;
  readonly text?: string;
};

const fileOf = ({ cwd = '/work/ledger-core', text = 'Why twice?' }: LinesParams = {}): File => {
  const base = { sessionId: 'mock-1', cwd, gitBranch: 'main', timestamp: '2026-06-01T09:00:00Z' };
  const lines = [
    { type: 'ai-title', aiTitle: 'Fix duplicate credit' },
    { ...base, type: 'user', uuid: 'u1', message: { role: 'user', content: text } },
    {
      ...base,
      type: 'assistant',
      uuid: 'a1',
      message: { role: 'assistant', content: [{ type: 'text', text: 'The retry has no key.' }] },
    },
  ];
  return new File([lines.map((line) => JSON.stringify(line)).join('\n')], 'mock.jsonl');
};

let useAppStore: StoryStore;
const importSession = vi.fn();
const findImportedSession = vi.fn();
const navigate = vi.fn();

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  importSession.mockReset().mockResolvedValue({ session });
  findImportedSession.mockReset().mockResolvedValue(null);
  navigate.mockReset();
  useAppStore.setState({
    currentWorkspaceId: WORKSPACE_ID,
    projects: [project],
    importSession,
    findImportedSession,
    navigate,
  });
});

afterEach(cleanup);

const open = () => {
  render(<SessionImportBridge />);
  act(() => requestSessionImport());
};

const choose = (file: File) =>
  fireEvent.change(screen.getByTestId('session-import-input'), { target: { files: [file] } });

const dialogText = () => document.querySelector('dialog')?.textContent ?? '';

const confirmButton = () => screen.findByRole('button', { name: 'Import session' });

describe('importing a session from the dialog', () => {
  it('stays closed until it is asked for', () => {
    render(<SessionImportBridge />);

    expect(screen.queryByText('Import a session')).toBeNull();
  });

  it('shows the conversation, picks the project of its folder and imports it there', async () => {
    open();
    choose(fileOf());
    const confirm = await confirmButton();

    const text = dialogText();
    expect(text).toContain('Fix duplicate credit');
    expect(text).toContain('From Claude Code');
    expect(text).toContain('2 messages');
    expect(text).toContain('Folder /work/ledger-core');
    expect(text).toContain('Why twice?');
    expect(text).toContain('The retry has no key.');
    expect(text).toContain('The session starts on a new branch.');
    expect(importSession).not.toHaveBeenCalled();

    fireEvent.click(confirm);
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));

    expect(importSession).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ workspaceId: WORKSPACE_ID, projectId: project.id }),
    );
    expect(screen.queryByText('Import a session')).toBeNull();
  });

  it('goes on without a project when the folder is not in the workspace', async () => {
    open();
    choose(fileOf({ cwd: '/elsewhere' }));
    fireEvent.click(await confirmButton());

    await vi.waitFor(() =>
      expect(importSession).toHaveBeenCalledWith(expect.objectContaining({ projectId: null })),
    );
  });

  it('says why a file is refused and lets you choose another', async () => {
    open();
    choose(new File(['{"name":"ledger-core"}'], 'mock.json'));
    expect(
      await screen.findByText("This isn't a Claude Code or Codex session file."),
    ).toBeDefined();

    choose(fileOf());
    expect(await confirmButton()).toBeDefined();
  });

  it('keeps the dialog open on a failure and tries again', async () => {
    importSession.mockRejectedValueOnce(new Error('mock'));
    open();
    choose(fileOf());
    fireEvent.click(await confirmButton());

    expect(await screen.findByText("Couldn't import the session.")).toBeDefined();
    expect(navigate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
    expect(importSession).toHaveBeenCalledTimes(2);
  });

  it('warns about an earlier import and opens it', async () => {
    findImportedSession.mockResolvedValue(brandId<SessionId>({ value: 'session-earlier' }));
    open();
    choose(fileOf());

    expect(await screen.findByText('You already imported this session.')).toBeDefined();
    expect(dialogText()).toContain('Import again');
    fireEvent.click(screen.getByRole('button', { name: 'Open it' }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(importSession).not.toHaveBeenCalled();
  });

  it('says so when it cannot look for an earlier import', async () => {
    findImportedSession.mockRejectedValue(new Error('mock'));
    open();
    choose(fileOf());

    expect(
      await screen.findByText("Couldn't check if you already imported this session."),
    ).toBeDefined();
  });

  it('drops the answer of a reading that was cancelled', async () => {
    let answer: (id: SessionId | null) => void = () => undefined;
    findImportedSession.mockImplementation(
      () =>
        new Promise<SessionId | null>((resolve) => {
          answer = resolve;
        }),
    );
    open();
    choose(fileOf());
    await vi.waitFor(() => expect(findImportedSession).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await act(async () => answer(null));

    expect(dialogText()).toContain('Choose file');
    expect(screen.queryByRole('button', { name: 'Import session' })).toBeNull();
  });

  it('imports into the workspace it was opened in, even after a switch', async () => {
    open();
    act(() => useAppStore.setState({ currentWorkspaceId: OTHER_WORKSPACE_ID }));
    choose(fileOf());
    fireEvent.click(await confirmButton());

    await vi.waitFor(() =>
      expect(importSession).toHaveBeenCalledWith(
        expect.objectContaining({ workspaceId: WORKSPACE_ID }),
      ),
    );
    await vi.waitFor(() => expect(screen.queryByText('Import a session')).toBeNull());
    expect(navigate).not.toHaveBeenCalled();
  });
});
