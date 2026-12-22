// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../../../store/storyHarness';
import type { SessionRun } from '../../../../../sessionRunsOf';
import { RunsBulkBar } from './index';

const SESSION_ID = brandId<SessionId>({ value: 'session-payments' });

let useAppStore: StoryStore;

type RunParams = {
  readonly id: string;
  readonly kind: 'auto' | 'agent';
  readonly isInProgress: boolean;
};

const runOf = ({ id, kind, isInProgress }: RunParams): SessionRun => {
  const agentId = brandId<AgentId>({ value: `agent-${id}` });
  return {
    id,
    kind,
    shape: 'lead',
    title: id,
    origin: '',
    dot: 'idle',
    run: isInProgress ? 'running' : 'over',
    stateWord: '',
    isInProgress,
    isWaiting: false,
    isArchived: false,
    isFinished: !isInProgress,
    isUnread: false,
    isRestartStopped: false,
    progress: '',
    startedAt: 0,
    agentIds: [agentId],
    open: kind === 'auto' ? { kind: 'auto', agentId } : { kind: 'agent', agentId },
    verb: null,
    branches: [],
    goneBranches: [],
  };
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const mountBar = ({
  runs,
  onClear = vi.fn(),
}: {
  readonly runs: ReadonlyArray<SessionRun>;
  readonly onClear?: () => void;
}) =>
  render(
    <RunsBulkBar
      sessionId={SESSION_ID}
      runs={runs}
      total={4}
      onClear={onClear}
      onSelectAll={vi.fn()}
    />,
  );

describe('runs bulk bar', () => {
  it('stops every working agent run of the selection and clears it', async () => {
    const cancel = vi.fn(async () => undefined);
    useAppStore.setState({ cancelCurrentTurn: cancel });
    const onClear = vi.fn();
    mountBar({
      onClear,
      runs: [
        runOf({ id: 'ledger-core', kind: 'agent', isInProgress: true }),
        runOf({ id: 'notify-relay', kind: 'agent', isInProgress: false }),
        runOf({ id: 'northwind', kind: 'agent', isInProgress: true }),
        runOf({ id: 'lead', kind: 'auto', isInProgress: true }),
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Stop selected runs' }));

    await waitFor(() => expect(onClear).toHaveBeenCalledTimes(1));
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledWith(SESSION_ID, 'agent-ledger-core', 'user');
    expect(cancel).toHaveBeenCalledWith(SESSION_ID, 'agent-northwind', 'user');
  });

  it('keeps the selection and reports when a stop fails', async () => {
    const failure = new Error('stop failed');
    const report = vi.fn();
    useAppStore.setState({
      cancelCurrentTurn: vi.fn(async () => {
        throw failure;
      }),
      reportError: report,
    });
    const onClear = vi.fn();
    mountBar({ onClear, runs: [runOf({ id: 'ledger-core', kind: 'agent', isInProgress: true })] });

    fireEvent.click(screen.getByRole('button', { name: 'Stop selected runs' }));

    await waitFor(() => expect(report).toHaveBeenCalledTimes(1));
    expect(onClear).not.toHaveBeenCalled();
  });

  it('disables the verb when no selected run is working', () => {
    mountBar({ runs: [runOf({ id: 'ledger-core', kind: 'agent', isInProgress: false })] });

    expect(
      screen.getByRole('button', { name: 'Stop selected runs' }).hasAttribute('disabled'),
    ).toBe(true);
  });
});
