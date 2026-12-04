// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId, type ProviderRunId, type SessionId } from '@goodboy/types';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import type { TranscriptItem } from '../../chat/utils/transcript-items';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@tauri-apps/api/core', () => ({ invoke }));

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

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  invoke.mockReset();
  reportError.mockClear();
  appendTurnEvent.mockClear();
  useAppStore.setState({ reportError, appendTurnEvent });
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
    invoke.mockImplementation(async (command: string) =>
      command === 'worktree_writer_acquire' ? lease(true) : undefined,
    );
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

  it('keeps the card as it was and shows the reason when the edit was already pushed', async () => {
    invoke.mockImplementation(async (command: string) => {
      if (command === 'worktree_writer_acquire') {
        return lease(true);
      }
      if (command === 'worktree_lead_edit_undo') {
        throw { kind: 'pushed', message: 'the edit was already pushed, so it is not undone here' };
      }
      return undefined;
    });
    draw();

    fireEvent.click(screen.getByRole('button', { name: 'Undo edit' }));

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(appendTurnEvent).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Undo edit' })).toBeTruthy();
  });

  it('does not touch git while an agent holds the folder', async () => {
    invoke.mockImplementation(async (command: string) =>
      command === 'worktree_writer_acquire' ? lease(false) : undefined,
    );
    draw();

    fireEvent.click(screen.getByRole('button', { name: 'Undo edit' }));

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(invoke).not.toHaveBeenCalledWith('worktree_lead_edit_undo', expect.anything());
    expect(appendTurnEvent).not.toHaveBeenCalled();
  });

  it('shows an undone edit with no Undo', () => {
    draw({ item: { ...APPLIED, state: 'undone', key: 'lead-edit-a1f3c9e-undone' } });

    expect(screen.getByText('Undone: docs: fix receive')).toBeTruthy();
    expect(screen.getByText('The commit was reverted. Nothing was pushed.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo edit' })).toBeNull();
  });
});
