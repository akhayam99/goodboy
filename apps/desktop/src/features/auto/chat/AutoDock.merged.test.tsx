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
import { startLeadFromNotes } from '../startLeadFromNotes';
import { registerWithdrawPort, type WithdrawPort } from '../withdrawPort';
import { AutoDockUnderTest } from '../testing/AutoDockUnderTest';
import { FIXTURE_SESSION, aView } from '../testing/autoViewFixtures';

let useAppStore: StoryStore;

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const ROOT = anAgent({ id: brandId<AgentId>({ value: 'agent-auto' }) });
const NEW_TASK = brandId<SessionId>({ value: 'session-ledger-core-next' });

const HELD = { rowId: 'outbox-held-1', text: 'start the audit export for ledger-core' };

const viewOf = (isHeld: boolean): AutoTreeView => ({
  ...aView(),
  mergedHold: isHeld ? HELD : null,
});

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

  it('keeps the message held and says so when the new Lead cannot start', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    vi.mocked(startLeadFromNotes).mockRejectedValue(new Error('This task is no longer here'));
    renderDock(viewOf(true));

    fireEvent.click(screen.getByRole('button', { name: 'Start a new Lead' }));

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(withdraw).not.toHaveBeenCalled();
    screen.getByRole('button', { name: 'Start a new Lead' });
  });
});
