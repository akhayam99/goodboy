// @vitest-environment happy-dom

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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { VoiceTurnItem } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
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
import { NAMES } from '../../../../shared/utils/names';
import type { VoiceHistoryStepEntry } from '../../../../store/slices/voice/state';
import { turnEntryOf } from '../../turnEntryOf';
import { CONFIRM_READ_MS } from '../../confirmReadMs';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { AssistantPane } from './index';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ workspaceId: A.workspaceId, goal: 'Retry the webhook in payments-api' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({ voice_engine_warm: () => undefined });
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

type SeedParams = {
  readonly id: string;
  readonly said: string;
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly steps: ReadonlyArray<VoiceHistoryStepEntry>;
};

const seedTurn = ({ id, said, items, steps }: SeedParams): void => {
  const entry = turnEntryOf({
    id,
    said,
    source: 'typed',
    outcome: 'Answered',
    status: 'done',
    steps,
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

const field = (): HTMLElement => screen.getByRole('textbox', { name: `Talk to ${ASSISTANT_NAME}` });

type RequiredParams<Value> = {
  readonly value: Value | null;
  readonly name: string;
};

const required = <Value,>({ value, name }: RequiredParams<Value>): Value => {
  if (value === null) {
    throw new Error(`${name} is not rendered`);
  }
  return value;
};

const typeAndSend = ({ text }: { readonly text: string }): void => {
  fireEvent.change(field(), { target: { value: text } });
  fireEvent.keyDown(field(), { key: 'Enter' });
};

const asked = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-voice-card="message"]');

describe('what Goodboy does, in the chat', () => {
  it('shows every step at once and asks at the place of the step', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
      utterance: 'mark, send, mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.mark', args: { sessionId: A.id } },
        { commandId: 'test.send', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: B.id } },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const block = required({ value: asked(), name: 'the question' });
    const rows = [...(block.parentElement?.children ?? [])];
    expect(rows).toHaveLength(3);
    expect(rows[0]?.textContent).toContain(`Marked ${A.id}`);
    expect(rows[1]).toBe(block);
    within(block).getByText(`Send to ${B.id}?`);
    expect(rows[2]?.textContent).toContain(`Mark ${B.id}`);

    fireEvent.click(within(block).getByRole('button', { name: 'Send' }));

    await waitFor(() =>
      expect(document.querySelector('[data-assistant-acts="folded"]')?.textContent).toContain(
        `Marked ${A.id} and 2 more`,
      ),
    );
    expect(document.querySelectorAll('[data-voice-step]')).toHaveLength(0);
  });

  it('confirms with Enter in an empty box, once the question had time to be read', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<AssistantPane onClose={() => undefined} />);
    act(() => field().focus());
    const readFor = ({ ms }: { readonly ms: number }): void =>
      act(() =>
        store.setState((state) => ({
          voiceConfirmWait:
            state.voiceConfirmWait === null
              ? null
              : { ...state.voiceConfirmWait, askedAt: Date.now() - ms },
        })),
      );

    readFor({ ms: CONFIRM_READ_MS - 200 });
    fireEvent.keyDown(field(), { key: 'Enter' });
    readFor({ ms: CONFIRM_READ_MS });
    fireEvent.keyDown(field(), { key: 'Enter', repeat: true });
    fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true });
    fireEvent.change(field(), { target: { value: 'wait' } });
    fireEvent.keyDown(field(), { key: 'Enter', isComposing: true });
    expect(kit.log).toEqual([]);

    fireEvent.change(field(), { target: { value: '' } });
    fireEvent.keyDown(field(), { key: 'Enter' });

    await waitFor(() => expect(kit.log).toEqual([`send:${B.id}`]));
  });

  it('answers a question that needs no model with the answer, not with the name of the step', async () => {
    render(<AssistantPane onClose={() => undefined} />);

    typeAndSend({ text: 'what is running' });

    const answer = await waitFor(() =>
      required({
        value: document.querySelector<HTMLElement>('[data-assistant-answer]'),
        name: 'the answer',
      }),
    );
    const turn = store.getState().voiceTurns[store.getState().voiceTurnIds[0] ?? ''];
    expect(turn?.steps.map((step) => step.commandId)).toEqual(['ask.running']);
    expect(answer.textContent).toBe(turn?.outcome);
    expect(document.querySelector('[data-voice-step]')).toBeNull();
  });

  it('shows what it did as one line with Undo, and folds several changes into one that opens', () => {
    const stepOf = ({ index, text }: { readonly index: number; readonly text: string }) =>
      ({
        index,
        commandId: 'board.filter',
        text,
        status: 'done',
        reason: null,
        touched: [],
        inverse: null,
        undoId: `undo-${index}`,
      }) satisfies VoiceHistoryStepEntry;
    seedTurn({
      id: 'turn-lone',
      said: 'filter the board by payments-api',
      steps: [stepOf({ index: 0, text: 'Filter board by payments-api' })],
      items: [
        { kind: 'action', stepIndex: 0 },
        { kind: 'end', text: 'Done.' },
      ],
    });
    seedTurn({
      id: 'turn-many',
      said: 'archive these two',
      steps: [
        stepOf({ index: 0, text: 'Archive Rotate the processor' }),
        stepOf({ index: 1, text: 'Archive Per-tenant limits' }),
      ],
      items: [
        { kind: 'action', stepIndex: 0 },
        { kind: 'action', stepIndex: 1 },
        { kind: 'end', text: 'Done, 2 steps.' },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const lone = required({
      value: document.querySelectorAll<HTMLElement>('[data-assistant-turn]')[0] ?? null,
      name: 'the lone turn',
    });
    expect(within(lone).getAllByRole('button', { name: NAMES.undoVoiceCommand })).toHaveLength(1);
    expect(within(lone).queryByText('Undo all')).toBeNull();
    expect(lone.querySelector('[data-assistant-end]')).toBeNull();
    within(lone).getByText('Filtered board by payments-api');
    const many = required({
      value: document.querySelectorAll<HTMLElement>('[data-assistant-turn]')[1] ?? null,
      name: 'the turn with two changes',
    });
    within(many).getByText('Archived Rotate the processor and Per-tenant limits');
    expect(within(many).getAllByText('Undo')).toHaveLength(1);
    expect(many.querySelectorAll('[data-voice-step]')).toHaveLength(0);
    expect(many.querySelector('[data-assistant-end]')).toBeNull();

    fireEvent.click(within(many).getByRole('button', { expanded: false }));

    within(many).getByText('Archived Per-tenant limits');
    const slots = within(many)
      .getAllByText('Undo')
      .map((button) => button.closest('[data-step-action]'));
    expect(slots).toHaveLength(2);
    expect(slots.every((slot) => slot?.parentElement?.tagName === 'LI')).toBe(true);
  });
});
