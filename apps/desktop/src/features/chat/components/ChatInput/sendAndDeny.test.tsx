// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../store/storyHarness';
import { queueOnlyInvoke } from '../../../../test/queueOnlyInvoke';
import { aDelegation, aView } from '../../../auto/testing/autoViewFixtures';
import { registerAutoUserTurnPort } from '../../../auto/autoUserTurnPort';
import { askBatchOf } from '../../../permissions/askBatchOf';
import { ChatInput } from './index';

const ROOT_ID = brandId<AgentId>({ value: 'agent-lead' });
const CHILD_ID = brandId<AgentId>({ value: 'agent-implementer' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-ask' });
const AT = brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' });
const DRAFT = 'Use pnpm store prune, keep node_modules.';
const session = aSession({ goal: 'Reinstall dependencies in payments-api' });

type AppState = ReturnType<StoryStore['getState']>;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command?: unknown, args?: unknown) =>
    queueOnlyInvoke({ command, args }),
  );
});

afterEach(() => {
  cleanup();
  registerAutoUserTurnPort({ port: null });
  localStorage.clear();
});

const permissionTranscript = () => [
  {
    kind: 'permission_request' as const,
    runId: RUN_ID,
    toolUseId: 'tool-1',
    toolName: 'Bash',
    input: { command: 'rm -rf node_modules' },
    at: AT,
  },
];

const seedSingleAsk = () => {
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [anAgent({ id: ROOT_ID, status: 'running' })] },
    agentTurnState: { [ROOT_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: AT } },
    transcripts: { [ROOT_ID]: permissionTranscript() },
    agentDraft: { [ROOT_ID]: DRAFT },
  });
};

const seedChildAsk = () => {
  const view = aView({
    delegations: [
      {
        ...aDelegation({ key: 'implementer', role: 'implementer', state: 'running' }),
        childAgentId: CHILD_ID,
      },
    ],
  });
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: {
      [session.id]: [
        anAgent({ id: ROOT_ID, status: 'completed' }),
        anAgent({ id: CHILD_ID, status: 'running' }),
      ],
    },
    autoTreeViews: { [session.id]: [{ ...view, tree: { ...view.tree, rootAgentId: ROOT_ID } }] },
    agentTurnState: {
      [ROOT_ID]: { kind: 'idle', lastActivityAt: AT },
      [CHILD_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: AT },
    },
    transcripts: { [CHILD_ID]: permissionTranscript() },
    agentDraft: { [ROOT_ID]: DRAFT },
  });
};

const mount = () =>
  render(
    <ToastProvider>
      <ChatInput session={session} agentId={ROOT_ID} />
    </ToastProvider>,
  );

const sendAndDeny = async () => {
  const button = await screen.findByRole('button', { name: 'Send and deny' });
  expect(button.hasAttribute('disabled')).toBe(false);
  await act(async () => {
    fireEvent.click(button);
  });
};

const delivered = async () => ({ isDelivered: true, failure: null });

describe('Writing while a permission waits', () => {
  it('sends the typed message to the agent that asks, through the one send path', async () => {
    seedSingleAsk();
    const send = vi.fn<AppState['sendAgentMessage']>(delivered);
    useAppStore.setState({ sendAgentMessage: send });
    mount();

    await sendAndDeny();

    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]?.[0].turn).toMatchObject({ agentId: ROOT_ID, content: DRAFT });
  });

  it('sends a message to the Lead as a plain send and leaves the ask of a subagent open', async () => {
    seedChildAsk();
    const send = vi.fn<AppState['sendAgentMessage']>(delivered);
    useAppStore.setState({ sendAgentMessage: send });
    mount();

    expect(screen.queryByRole('button', { name: 'Send and deny' })).toBeNull();
    const button = await screen.findByRole('button', { name: 'Send' });
    await act(async () => {
      fireEvent.click(button);
    });

    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]?.[0].turn).toMatchObject({ agentId: ROOT_ID, content: DRAFT });
    expect(
      askBatchOf({ events: useAppStore.getState().transcripts[CHILD_ID] ?? [] }).open,
    ).toHaveLength(1);
    expect(screen.queryByText(/will deny this/)).toBeNull();
  });
});
