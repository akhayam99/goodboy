// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../startLeadFromNotes', () => ({ startLeadFromNotes: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { registerSendNowPort, type SendNowPort } from '../sendNowPort';
import { realLeadStartPorts } from '../realLeadStartPorts';
import { startLeadFromNotes } from '../startLeadFromNotes';
import { registerWithdrawPort, type WithdrawPort } from '../withdrawPort';
import { AutoDockUnderTest } from '../testing/AutoDockUnderTest';
import { FIXTURE_SESSION, aView } from '../testing/autoViewFixtures';

let useAppStore: StoryStore;

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const ROOT = anAgent({ id: brandId<AgentId>({ value: 'agent-auto' }) });
const NEW_TASK = brandId<SessionId>({ value: 'session-ledger-core-next' });

const HELD = {
  rowId: 'outbox-held-1',
  text: 'start the audit export for ledger-core',
  hasAttachments: false,
};
const HELD_NEXT = {
  rowId: 'outbox-held-2',
  text: 'and a footer for the csv',
  hasAttachments: false,
};
const HELD_PICTURE = {
  rowId: 'outbox-held-3',
  text: 'match this mockup',
  hasAttachments: true,
};

type HoldParams = {
  readonly messages: ReadonlyArray<typeof HELD>;
  readonly endedAs?: 'merged' | 'closed';
};

const holdOf = ({ messages, endedAs = 'merged' }: HoldParams): AutoTreeView => ({
  ...aView(),
  mergedHold: { messages, endedAs },
});

const viewOf = (isHeld: boolean): AutoTreeView =>
  isHeld ? holdOf({ messages: [HELD] }) : { ...aView(), mergedHold: null };

const renderDock = (view: AutoTreeView) => {
  useAppStore.setState({
    sessions: [aSession({ id: FIXTURE_SESSION, workspaceId: WORKSPACE.id })],
    autoTreeViews: { [FIXTURE_SESSION]: [view] },
    loadAutoTrees: async () => undefined,
  });
  return render(<AutoDockUnderTest view={view} rootAgent={ROOT} onOpenArtifact={vi.fn()} />);
};

const sendNow = vi.fn<SendNowPort>(async () => ({ kind: 'retried' }));
const withdraw = vi.fn<WithdrawPort>(async () => ({ kind: 'withdrawn' }));

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  sendNow.mockClear();
  withdraw.mockClear();
  vi.mocked(startLeadFromNotes).mockReset();
  vi.mocked(startLeadFromNotes).mockResolvedValue({ sessionId: NEW_TASK, isNew: true });
  registerSendNowPort({ port: sendNow });
  registerWithdrawPort({ port: withdraw });
});

afterEach(() => {
  cleanup();
  registerSendNowPort({ port: null });
  registerWithdrawPort({ port: null });
});

describe('AutoDock merged branch card', () => {
  it('names the merged branch and offers a new Lead or to continue here', () => {
    renderDock(viewOf(true));

    screen.getByText('This branch is merged.');
    screen.getByText('Your message is waiting. Choose where it goes.');
    screen.getByRole('button', { name: 'Start a new Lead' });
    screen.getByRole('button', { name: 'Continue here' });
  });

  it('draws nothing when no message is held', () => {
    renderDock(viewOf(false));

    expect(document.querySelector('[data-merged-card]')).toBeNull();
  });

  it('sends the held message to this Lead once on Continue here', async () => {
    renderDock(viewOf(true));

    fireEvent.click(screen.getByRole('button', { name: 'Continue here' }));

    await waitFor(() => expect(sendNow).toHaveBeenCalledTimes(1));
    expect(sendNow).toHaveBeenCalledWith({ treeId: expect.any(String), rowId: HELD.rowId });
    expect(withdraw).not.toHaveBeenCalled();
    expect(startLeadFromNotes).not.toHaveBeenCalled();
  });

  it('starts a new Lead with the message as its goal and takes the message back', async () => {
    renderDock(viewOf(true));

    fireEvent.click(screen.getByRole('button', { name: 'Start a new Lead' }));

    await waitFor(() => expect(withdraw).toHaveBeenCalledTimes(1));
    expect(startLeadFromNotes).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: FIXTURE_SESSION, goal: HELD.text }),
    );
    expect(withdraw).toHaveBeenCalledWith({ treeId: expect.any(String), rowId: HELD.rowId });
    expect(sendNow).not.toHaveBeenCalled();
  });

  it('takes the message first, and puts it back with an honest error when the new Lead cannot start', async () => {
    const reportError = vi.fn(async (_report: { error: unknown }) => undefined);
    const sendTurn = vi.fn(async () => ({ blockedOverBudget: false, isBranchHeld: true }));
    useAppStore.setState({ reportError, sendTurn });
    vi.mocked(startLeadFromNotes).mockRejectedValue(new Error('This task is no longer here'));
    renderDock(viewOf(true));

    fireEvent.click(screen.getByRole('button', { name: 'Start a new Lead' }));

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(withdraw.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(startLeadFromNotes).mock.invocationCallOrder[0] ?? 0,
    );
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({ content: HELD.text, origin: 'operator' }),
    );
    expect(String(reportError.mock.calls[0]?.[0].error)).toContain(
      'Your messages are held on this branch again.',
    );
  });

  it('says the messages were not put back when putting them back fails too', async () => {
    const reportError = vi.fn(async (_report: { error: unknown }) => undefined);
    useAppStore.setState({
      reportError,
      sendTurn: vi.fn(async () => Promise.reject(new Error('no'))),
    });
    vi.mocked(startLeadFromNotes).mockRejectedValue(new Error('This task is no longer here'));
    renderDock(viewOf(true));

    fireEvent.click(screen.getByRole('button', { name: 'Start a new Lead' }));

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(String(reportError.mock.calls[0]?.[0].error)).toContain("couldn't be put back");
  });

  it('says the pull request is closed when it was closed without a merge', () => {
    renderDock(holdOf({ messages: [HELD], endedAs: 'closed' }));

    screen.getByText('This pull request is closed.');
    expect(screen.queryByText('This branch is merged.')).toBeNull();
  });

  it('continues every held message of the generation, oldest first', async () => {
    renderDock(holdOf({ messages: [HELD, HELD_NEXT] }));

    fireEvent.click(screen.getByRole('button', { name: 'Continue here' }));

    await waitFor(() => expect(sendNow).toHaveBeenCalledTimes(1));
    expect(sendNow).toHaveBeenCalledWith({ treeId: expect.any(String), rowId: HELD.rowId });
  });

  it('carries every held text as the goal and withdraws all of them', async () => {
    renderDock(holdOf({ messages: [HELD, HELD_NEXT] }));

    fireEvent.click(screen.getByRole('button', { name: 'Start a new Lead' }));

    await waitFor(() => expect(withdraw).toHaveBeenCalledTimes(2));
    expect(startLeadFromNotes).toHaveBeenCalledWith(
      expect.objectContaining({ goal: `${HELD.text}\n\n${HELD_NEXT.text}` }),
    );
    expect(withdraw.mock.calls.map(([call]) => call.rowId)).toEqual([HELD.rowId, HELD_NEXT.rowId]);
  });

  it('keeps a message with a picture held, because a new Lead cannot carry it', async () => {
    renderDock(holdOf({ messages: [HELD, HELD_PICTURE] }));

    fireEvent.click(screen.getByRole('button', { name: 'Start a new Lead' }));

    await waitFor(() => expect(withdraw).toHaveBeenCalledTimes(1));
    expect(startLeadFromNotes).toHaveBeenCalledWith(expect.objectContaining({ goal: HELD.text }));
    expect(withdraw).toHaveBeenCalledWith({ treeId: expect.any(String), rowId: HELD.rowId });
  });

  it('offers only Continue here when every held message has a picture', () => {
    renderDock(holdOf({ messages: [HELD_PICTURE] }));

    expect(screen.queryByRole('button', { name: 'Start a new Lead' })).toBeNull();
    screen.getByRole('button', { name: 'Continue here' });
  });

  it('starts no Lead when taking the message back failed, and leaves it held', async () => {
    withdraw.mockResolvedValue({ kind: 'refused', message: 'The message is busy.' });
    const sendTurn = vi.fn(async () => ({ blockedOverBudget: false, isBranchHeld: true }));
    useAppStore.setState({ sendTurn, reportError: vi.fn(async () => undefined) });
    renderDock(viewOf(true));

    fireEvent.click(screen.getByRole('button', { name: 'Start a new Lead' }));

    await waitFor(() => expect(withdraw).toHaveBeenCalledTimes(1));
    expect(startLeadFromNotes).not.toHaveBeenCalled();
  });
});
