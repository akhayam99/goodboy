// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId, type ProviderRunId, type SessionId } from '@goodboy/types';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import type { TranscriptItem } from '../../chat/utils/transcript-items';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);

import { LeadEditCard } from './LeadEditCard';

type LeadEditItem = Extract<TranscriptItem, { kind: 'lead_edit' }>;

const SESSION = brandId<SessionId>({ value: 'session-1' });
const AGENT = brandId<AgentId>({ value: 'agent-lead' });

const APPLIED: LeadEditItem = {
  kind: 'lead_edit',
  key: 'lead-edit-a1f3c9e-applied',
  runId: brandId<ProviderRunId>({ value: 'run-1' }),
  state: 'applied',
  sha: 'a1f3c9e',
  parentSha: 'b2e4d8f',
  mountId: 'mount-notify-relay',
  worktreePath: '/work/harborline/notify-relay',
  branch: 'ak/webhook-docs',
  summary: 'docs: fix receive',
  files: [{ path: 'README.md', added: 1, removed: 1 }],
};

const lease = (isGranted: boolean) => ({
  path: APPLIED.worktreePath,
  holder: 'h',
  token: isGranted ? 't' : null,
  runId: null,
  isGranted,
  hasExited: false,
  waiting: [],
});

let useAppStore: StoryStore;
const reportError = vi.fn(async () => undefined);
const appendTurnEvent = vi.fn();
const navigate = vi.fn();

const invoke = storySpies.tauriInvoke;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  reportError.mockClear();
  appendTurnEvent.mockClear();
  navigate.mockClear();
  useAppStore.setState({ reportError, appendTurnEvent, navigate });
});

afterEach(cleanup);

type RenderParams = {
  readonly item?: LeadEditItem;
};

const draw = ({ item = APPLIED }: RenderParams = {}) =>
  render(<LeadEditCard item={item} sessionId={SESSION} agentId={AGENT} />);

describe('LeadEditCard', () => {
  it('says what changed, where, and offers Undo while it is not pushed', () => {
    draw();

    expect(screen.getByText('docs: fix receive')).toBeTruthy();
    expect(screen.getByText('README.md +1 -1 on ak/webhook-docs')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo edit' })).toBeTruthy();
  });

  it('records the undo only after the commit was taken back', async () => {
    stubStoryInvoke({
      worktree_writer_acquire: lease(true),
      worktree_writer_release: lease(false),
      worktree_lead_edit_undo: null,
    });
    draw();

    fireEvent.click(screen.getByRole('button', { name: 'Undo edit' }));

    await waitFor(() => expect(appendTurnEvent).toHaveBeenCalledTimes(1));
    expect(invoke).toHaveBeenCalledWith('worktree_lead_edit_undo', {
      args: {
        worktreePath: APPLIED.worktreePath,
        expectedBranch: 'ak/webhook-docs',
        sha: 'a1f3c9e',
        parentSha: 'b2e4d8f',
      },
    });
    expect(appendTurnEvent).toHaveBeenCalledWith(
      AGENT,
      SESSION,
      expect.objectContaining({ kind: 'lead_edit', state: 'undone', sha: 'a1f3c9e' }),
    );
    expect(reportError).not.toHaveBeenCalled();
  });

  it('keeps the card, shows the reason and drops Undo when the edit was already pushed', async () => {
    stubStoryInvoke({
      worktree_writer_acquire: lease(true),
      worktree_writer_release: lease(false),
      worktree_lead_edit_undo: () => {
        throw { kind: 'pushed', message: 'the edit was already pushed, so it is not undone here' };
      },
    });
    draw();

    fireEvent.click(screen.getByRole('button', { name: 'Undo edit' }));

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(appendTurnEvent).toHaveBeenCalledTimes(1);
    expect(appendTurnEvent).toHaveBeenCalledWith(
      AGENT,
      SESSION,
      expect.objectContaining({ kind: 'lead_edit', state: 'pushed', sha: 'a1f3c9e' }),
    );
  });

  it('reads a pushed card from the stored event, with no Undo, after a remount', () => {
    draw({ item: { ...APPLIED, state: 'pushed', key: 'lead-edit-a1f3c9e-pushed' } });

    expect(screen.getByText('a1f3c9e Pushed')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo edit' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Open in Changes' })).toBeTruthy();
  });

  it('does not touch git while an agent holds the folder', async () => {
    stubStoryInvoke({
      worktree_writer_acquire: lease(false),
      worktree_writer_cancel: lease(false),
    });
    draw();

    fireEvent.click(screen.getByRole('button', { name: 'Undo edit' }));

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(invoke).not.toHaveBeenCalledWith('worktree_lead_edit_undo', expect.anything());
    expect(appendTurnEvent).not.toHaveBeenCalled();
  });

  it('shows the short sha as Committed and opens the existing Changes of that mount', () => {
    draw();

    expect(screen.getByText('a1f3c9e Committed')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open in Changes' }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(navigate.mock.calls[0])).toContain('mount-notify-relay');
  });

  it('shows an undone edit with no Undo', () => {
    draw({ item: { ...APPLIED, state: 'undone', key: 'lead-edit-a1f3c9e-undone' } });

    expect(screen.getByText('Undone: docs: fix receive')).toBeTruthy();
    expect(screen.getByText('The commit was reverted. Nothing was pushed.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo edit' })).toBeNull();
    expect(screen.getByText('a1f3c9e Undone')).toBeTruthy();
  });
});
