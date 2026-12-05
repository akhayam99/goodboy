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
import { ChatInput } from './index';

const ROOT_ID = brandId<AgentId>({ value: 'agent-lead' });
const CHILD_ID = brandId<AgentId>({ value: 'agent-implementer' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-ask' });
const AT = brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' });
const DRAFT = 'Use pnpm store prune, keep node_modules.';
const OVER_LIMIT = 'Every provider is over its limit. Change a limit or wait for the next period.';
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
  expect(button.dataset.variant).toBe('primary');
  await act(async () => {
    fireEvent.click(button);
  });
};

const delivered = async () => ({ isDelivered: true, failure: null });

describe('Send and deny from the composer', () => {
  it('sends the typed message to the agent that asks, through the one send path', async () => {
    seedSingleAsk();
    const send = vi.fn<AppState['sendAgentMessage']>(delivered);
    useAppStore.setState({ sendAgentMessage: send });
    mount();

    await sendAndDeny();

    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]?.[0].turn).toMatchObject({ agentId: ROOT_ID, content: DRAFT });
  });

  it('answers the subagent whose ask the dock shows, never the Lead the box belongs to', async () => {
    seedChildAsk();
    const send = vi.fn<AppState['sendAgentMessage']>(delivered);
    const clearAgentAttachments = vi.fn<AppState['clearAgentAttachments']>();
    useAppStore.setState({ sendAgentMessage: send, clearAgentAttachments });
    mount();

    await sendAndDeny();

    expect(send.mock.calls[0]?.[0].turn).toMatchObject({ agentId: CHILD_ID, content: DRAFT });
    expect(send.mock.calls[0]?.[0].turn.override).toBeUndefined();
    await waitFor(() => expect(clearAgentAttachments).toHaveBeenCalledWith(ROOT_ID));
    expect(clearAgentAttachments).not.toHaveBeenCalledWith(CHILD_ID);
  });

  it('puts a refused message back in the box of the Lead with the reason, and leaves no row on the subagent', async () => {
    seedChildAsk();
    const refuse: AppState['sendAgentMessage'] = async ({ turn }) => {
      useAppStore.setState((state) => ({
        agentQueue: {
          ...state.agentQueue,
          [turn.agentId]: [
            {
              ...turn,
              sessionId: session.id,
              status: 'queued',
              createdAt: AT,
              hold: { reason: OVER_LIMIT },
            },
          ],
        },
      }));
      return { isDelivered: false, failure: null };
    };
    useAppStore.setState({ sendAgentMessage: refuse });
    mount();

    await sendAndDeny();

    await screen.findByText(OVER_LIMIT);
    expect(useAppStore.getState().agentDraft[ROOT_ID]).toBe(DRAFT);
    expect(useAppStore.getState().agentQueue[CHILD_ID] ?? []).toEqual([]);
  });
});
