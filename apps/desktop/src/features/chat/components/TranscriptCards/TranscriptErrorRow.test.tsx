// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type ProjectId,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { aMountView } from '../../../session/testing/aMountView';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { limitResetWordsOf } from '../../limitResetWordsOf';
import { TranscriptErrorRow } from './TranscriptErrorRow';

const NOW_MS = Date.UTC(2026, 9, 23, 12, 0, 0);
const RESET_MS = NOW_MS + 6 * 60 * 60 * 1000;
const RUN = brandId<ProviderRunId>({ value: 'run-harborline-1' });
const SESSION = brandId<SessionId>({ value: 'session-harborline-1' });
const AGENT = brandId<AgentId>({ value: 'agent-harborline-1' });
const MESSAGE = "You've hit your usage limit. Try again at 18:40.";
const AT = limitResetWordsOf({ resetAtMs: RESET_MS, nowMs: NOW_MS });

const sendTurn = vi.fn(async () => ({ blockedOverBudget: false }));

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.useFakeTimers({ now: NOW_MS });
  sendTurn.mockClear();
  useAppStore.setState({ sendTurn, limitStops: {} });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type SeedParams = {
  readonly resetAtMs?: number;
};

const seedStop = ({ resetAtMs = RESET_MS }: SeedParams = {}) =>
  useAppStore.setState({
    limitStops: {
      [RUN]: {
        runId: RUN,
        agentId: AGENT,
        sessionId: SESSION,
        provider: 'anthropic',
        resetAtMs,
        isScheduled: false,
        input: { sessionId: SESSION, agentId: AGENT, content: 'finish the export' },
      },
    },
  });

const click = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

describe('the limit panel in a stopped turn', () => {
  it('offers no continue button when no limit stop was recorded for the run', () => {
    render(<TranscriptErrorRow message={MESSAGE} runId={RUN} onRetry={() => undefined} />);

    expect(screen.queryByRole('button', { name: /^Continue / })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeNull();
  });

  it('offers the button with the reset time and starts nothing by itself', async () => {
    seedStop();
    render(<TranscriptErrorRow message={MESSAGE} runId={RUN} />);

    expect(screen.queryByRole('button', { name: `Continue ${AT}` })).not.toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RESET_MS - NOW_MS + 60_000);
    });
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('says on the click when it continues, and that the app may be closed', async () => {
    seedStop();
    render(<TranscriptErrorRow message={MESSAGE} runId={RUN} />);

    await click(`Continue ${AT}`);

    const words = screen.getByText(`Continues ${AT}, or when you next open this workspace.`);
    expect(words.parentElement?.contains(screen.getByText('Stopped'))).toBe(true);
    expect(words.parentElement?.contains(screen.getByRole('button', { name: 'Cancel' }))).toBe(
      false,
    );
    expect(screen.queryByRole('button', { name: `Continue ${AT}` })).toBeNull();
  });

  it('cancels a scheduled continue and offers the button again', async () => {
    seedStop();
    render(<TranscriptErrorRow message={MESSAGE} runId={RUN} />);
    await click(`Continue ${AT}`);

    await click('Cancel');

    expect(screen.queryByRole('button', { name: `Continue ${AT}` })).not.toBeNull();
  });

  it('offers to continue now once the limit has reset', () => {
    seedStop({ resetAtMs: NOW_MS - 1 });
    render(<TranscriptErrorRow message={MESSAGE} runId={RUN} />);

    expect(screen.queryByRole('button', { name: 'Continue now' })).not.toBeNull();
  });

  it('keeps the plain Retry next to the continue button', () => {
    seedStop();
    render(<TranscriptErrorRow message={MESSAGE} runId={RUN} onRetry={() => undefined} />);

    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeNull();
    expect(screen.queryByRole('button', { name: `Continue ${AT}` })).not.toBeNull();
  });
});

describe('Open transcript on a failed turn', () => {
  beforeEach(() => {
    useAppStore.setState({ currentSessionId: SESSION, drawer: null });
  });

  afterEach(() => {
    useAppStore.setState({ drawer: null });
  });

  it('sits next to Retry and opens the transcript drawer for that agent', () => {
    render(
      <TranscriptErrorRow
        message="The provider closed the connection."
        runId={RUN}
        sessionId={SESSION}
        agentId={AGENT}
        onRetry={() => undefined}
      />,
    );

    const labels = screen.getAllByRole('button').map((button) => button.textContent);
    expect(labels).toEqual(['Retry', 'Open transcript']);
    fireEvent.click(screen.getByRole('button', { name: 'Open transcript' }));

    expect(useAppStore.getState().drawer).toEqual({
      kind: 'transcript',
      sessionId: SESSION,
      payload: { agentId: AGENT },
    });
  });

  it('anchors the drawer to the failing call when it is known', () => {
    render(
      <TranscriptErrorRow
        message="The provider closed the connection."
        runId={RUN}
        sessionId={SESSION}
        agentId={AGENT}
        failedToolUseId="toolu-harborline-3"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open transcript' }));

    expect(useAppStore.getState().drawer).toEqual({
      kind: 'transcript',
      sessionId: SESSION,
      payload: { agentId: AGENT, toolUseId: 'toolu-harborline-3' },
    });
  });

  it('anchors the drawer to the turn when no failing call is known', () => {
    render(
      <TranscriptErrorRow
        message="The provider closed the connection."
        runId={RUN}
        sessionId={SESSION}
        agentId={AGENT}
        turn={2}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open transcript' }));

    expect(useAppStore.getState().drawer).toEqual({
      kind: 'transcript',
      sessionId: SESSION,
      payload: { agentId: AGENT, turn: 2 },
    });
  });

  it('is offered without Retry when the turn cannot be retried', () => {
    render(
      <TranscriptErrorRow
        message="The provider closed the connection."
        sessionId={SESSION}
        agentId={AGENT}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open transcript' })).not.toBeNull();
  });

  it('is not offered where the agent is unknown', () => {
    render(<TranscriptErrorRow message="The provider closed the connection." runId={RUN} />);

    expect(screen.queryByRole('button', { name: 'Open transcript' })).toBeNull();
  });

  it('is not offered inside the transcript drawer of the same agent', () => {
    useAppStore.setState({
      drawer: { kind: 'transcript', sessionId: SESSION, payload: { agentId: AGENT } },
    });
    render(
      <TranscriptErrorRow
        message="The provider closed the connection."
        sessionId={SESSION}
        agentId={AGENT}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Open transcript' })).toBeNull();
  });
});

describe('an older failure kept as one quiet line', () => {
  beforeEach(() => {
    useAppStore.setState({ currentSessionId: SESSION, drawer: null });
  });

  afterEach(() => {
    useAppStore.setState({ drawer: null });
  });

  it('says Failed here with no Retry and opens the failing call', () => {
    render(
      <TranscriptErrorRow
        message="The provider closed the connection."
        runId={RUN}
        sessionId={SESSION}
        agentId={AGENT}
        failedToolUseId="toolu-harborline-3"
        onRetry={() => undefined}
        isRecordOnly
      />,
    );

    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Failed here' }));

    expect(useAppStore.getState().drawer).toEqual({
      kind: 'transcript',
      sessionId: SESSION,
      payload: { agentId: AGENT, toolUseId: 'toolu-harborline-3' },
    });
  });

  it('still opens another failing call while the steps already show this agent', () => {
    useAppStore.setState({
      drawer: {
        kind: 'transcript',
        sessionId: SESSION,
        payload: { agentId: AGENT, toolUseId: 'toolu-harborline-1' },
      },
    });
    render(
      <TranscriptErrorRow
        message="The provider closed the connection."
        runId={RUN}
        sessionId={SESSION}
        agentId={AGENT}
        failedToolUseId="toolu-harborline-3"
        isRecordOnly
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Failed here' }));

    expect(useAppStore.getState().drawer).toEqual({
      kind: 'transcript',
      sessionId: SESSION,
      payload: { agentId: AGENT, toolUseId: 'toolu-harborline-3' },
    });
  });
});

describe('the missing folder line', () => {
  const view = aMountView({
    key: 'ledger-core',
    sessionId: SESSION,
    projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
    projectName: 'ledger-core',
    branch: 'main',
  });
  const MOUNT = view.id;
  const attachMount = vi.fn(async () => view);

  const seedMount = ({ diskState }: { readonly diskState: 'missing' | 'present' }) =>
    useAppStore.setState({
      attachMount,
      sessionMounts: {
        [SESSION]: [{ ...view, diskState }],
      },
    });

  it('offers the mount action Reopen while the folder is gone, and reopens that mount', () => {
    attachMount.mockClear();
    seedMount({ diskState: 'missing' });
    render(
      <TranscriptErrorRow
        message="The folder of ledger-core is gone. Reopen it, then retry."
        runId={RUN}
        sessionId={SESSION}
        agentId={AGENT}
        mountId={MOUNT}
        onRetry={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }));

    expect(attachMount).toHaveBeenCalledExactlyOnceWith({ sessionId: SESSION, mountId: MOUNT });
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeNull();
  });

  it('offers no Reopen once the folder is back', () => {
    seedMount({ diskState: 'present' });
    render(
      <TranscriptErrorRow
        message="The folder of ledger-core is gone. Reopen it, then retry."
        runId={RUN}
        sessionId={SESSION}
        agentId={AGENT}
        mountId={MOUNT}
        onRetry={() => undefined}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Reopen' })).toBeNull();
  });
});
