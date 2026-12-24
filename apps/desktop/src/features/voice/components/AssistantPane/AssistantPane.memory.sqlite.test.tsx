vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import type { VoiceTurnItem } from '@goodboy/types';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { turnEntryOf } from '../../turnEntryOf';
import { AssistantPane } from './index';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ workspaceId: A.workspaceId, goal: 'Retry the webhook in payments-api' });

type SeedParams = {
  readonly id: string;
  readonly said: string;
  readonly items: ReadonlyArray<VoiceTurnItem>;
};

type RequiredParams<Value> = {
  readonly value: Value | null;
  readonly name: string;
};

let store: StoryStore;

const seedTurn = ({ id, said, items }: SeedParams): void => {
  const entry = turnEntryOf({
    id,
    said,
    source: 'voice',
    outcome: 'Answered',
    status: 'done',
    steps: [],
    createdAt: new Date().toISOString(),
    languages: ['en'],
    items,
    workspaceId: A.workspaceId,
  });
  store.setState((state) => ({
    voiceTurns: { ...state.voiceTurns, [id]: entry },
    voiceTurnIds: [id, ...state.voiceTurnIds],
  }));
};

const required = <Value,>({ value, name }: RequiredParams<Value>): Value => {
  if (value === null) {
    throw new Error(`${name} is not rendered`);
  }
  return value;
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({ open_privacy_settings: () => null, voice_engine_warm: () => undefined });
  store.setState({
    sessions: [A, B],
    currentSessionId: A.id,
    currentWorkspaceId: A.workspaceId,
  });
  await storySqlite().execute(
    'INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [A.workspaceId, 'Harborline', 'harborline', 1, 1],
  );
});

afterEach(() => {
  cleanup();
});

describe('the Goodboy pane and the memory of the conversation', () => {
  it('never shows a tool id for a read, also one saved by an older build', () => {
    seedTurn({
      id: 'turn-old-read',
      said: 'can you see the terminal',
      items: [
        {
          kind: 'read',
          tool: 'look.terminal',
          label: 'look.terminal',
          concluded: 'Terminal: 60 lines',
          isUntrusted: true,
        },
        {
          kind: 'read',
          tool: 'look.page',
          label: 'look.page',
          concluded: 'Page: 2,000 characters',
          isUntrusted: true,
        },
        { kind: 'answer', markdown: 'Yes.', refs: [], asOf: null },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    expect(document.querySelector('[data-assistant-read]')?.textContent).toBe(
      'Read the terminal and the page in the browser',
    );
    expect(screen.queryByText(/look\./)).toBeNull();
  });

  it('says on the card why it asks, only when outside text is the reason', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<AssistantPane onClose={() => undefined} />);

    expect(document.querySelector('[data-voice-confirm-reason]')).toBeNull();

    const plan = required({ value: store.getState().voicePlan, name: 'the plan' });
    store.setState({
      voicePlan: {
        ...plan,
        steps: plan.steps.map((step) =>
          step.pending?.kind === 'confirm'
            ? { ...step, pending: { ...step.pending, reason: 'outsideText' } }
            : step,
        ),
      },
    });

    await waitFor(() =>
      expect(document.querySelector('[data-voice-confirm-reason]')?.textContent).toBe(
        'It asks because this conversation read text from outside the app.',
      ),
    );
  });

  it('shows the fixed sentence in your bubble and the raw words on hover', async () => {
    seedTurn({
      id: 'turn-heard',
      said: 'open the ledger-core terminal',
      items: [
        { kind: 'heard', raw: 'open the ledger core terminal' },
        { kind: 'end', text: 'Opened' },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const bubble = required({
      value: document.querySelector<HTMLElement>('[data-assistant-user] [data-chat-message]'),
      name: 'your bubble',
    });
    expect(bubble.textContent).toBe('open the ledger-core terminal');
    fireEvent.mouseEnter(required({ value: bubble.firstElementChild, name: 'the bubble anchor' }));

    expect((await screen.findByRole('tooltip')).textContent).toContain(
      'Heard as “open the ledger core terminal”',
    );
  });

  it('offers a new topic from the head only when there is a conversation, and draws a line after it', async () => {
    seedTurn({ id: 'turn-before', said: 'what needs me', items: [{ kind: 'end', text: 'Done' }] });
    render(<AssistantPane onClose={() => undefined} />);

    expect(screen.queryByRole('button', { name: 'Start a new topic' })).toBeNull();

    await store.getState().recordVoiceTurn({
      workspaceId: A.workspaceId,
      threadId: store.getState().ensureVoiceTopic({ workspaceId: A.workspaceId }),
      turn: {
        id: 'turn-before',
        said: 'what needs me',
        headline: 'Done',
        outcome: 'Done',
        refs: [],
      },
    });
    const old = required({ value: store.getState().voiceThread, name: 'the thread' });
    store.setState((state) => ({
      voiceTurns: Object.fromEntries(
        Object.entries(state.voiceTurns).map(([id, turn]) => [id, { ...turn, threadId: old.id }]),
      ),
    }));
    expect(screen.queryByTestId('topic-line')).toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: 'Start a new topic' }));

    await screen.findByTestId('topic-line');
    expect(store.getState().voiceThread?.id).not.toBe(old.id);
    screen.getByText('what needs me');
    expect(screen.queryByRole('button', { name: 'Start a new topic' })).toBeNull();
  });
});
