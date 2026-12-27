// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId, type IsoDateTime } from '@goodboy/types';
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
import { dictateInto } from '../../../voice/testing/dictateInto';
import { ChatInput } from './index';

const ROOT_ID = brandId<AgentId>({ value: 'agent-lead' });
const CHILD_ID = brandId<AgentId>({ value: 'agent-implementer' });
const AT = brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' });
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
  localStorage.clear();
});

const delivered = async () => ({ isDelivered: true, failure: null });

const seed = () => {
  const send = vi.fn<AppState['sendAgentMessage']>(delivered);
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: {
      [session.id]: [
        anAgent({ id: ROOT_ID, status: 'completed' }),
        anAgent({ id: CHILD_ID, status: 'completed' }),
      ],
    },
    agentTurnState: {
      [ROOT_ID]: { kind: 'idle', lastActivityAt: AT },
      [CHILD_ID]: { kind: 'idle', lastActivityAt: AT },
    },
    sendAgentMessage: send,
  });
  return send;
};

const Chat = ({ agentId }: { readonly agentId: AgentId }) => (
  <ToastProvider>
    <ChatInput session={session} agentId={agentId} />
  </ToastProvider>
);

const boxOf = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Message to the agent/ });

const settle = () => act(async () => undefined);

describe('a message to an agent, dictated and sent at once', () => {
  it('goes out once with its last words', async () => {
    const send = seed();
    render(<Chat agentId={ROOT_ID} />);
    const said = dictateInto({ element: boxOf() });
    said.hear({ words: 'Reinstall with pnpm' });
    fireEvent.keyDown(boxOf(), { key: 'Enter' });
    await settle();
    expect(send).not.toHaveBeenCalled();
    screen.getByText('Waiting for the last words');

    said.hear({ words: 'Reinstall with pnpm, keep the store', isFinal: true });
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(JSON.stringify(send.mock.calls[0])).toContain('Reinstall with pnpm, keep the store');
  });

  it('goes to nobody when I open another agent while it waits', async () => {
    const send = seed();
    const view = render(<Chat agentId={ROOT_ID} />);
    const said = dictateInto({ element: boxOf() });
    said.hear({ words: 'Reinstall with pnpm' });
    fireEvent.keyDown(boxOf(), { key: 'Enter' });
    view.rerender(<Chat agentId={CHILD_ID} />);
    said.hear({ words: 'Reinstall with pnpm, keep the store', isFinal: true });
    await settle();

    expect(send).not.toHaveBeenCalled();
  });
});
