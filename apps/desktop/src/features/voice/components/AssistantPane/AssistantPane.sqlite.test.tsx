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
import { NAMES } from '../../../../shared/utils/names';
import { turnEntryOf } from '../../turnEntryOf';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { AssistantPane } from './index';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

let store: StoryStore;
let themeOf: () => string;
let resetTheme: () => void;

beforeAll(async () => {
  store = await importStore();
  const theme = await import('../../../../shared/lib/theme');
  themeOf = () => theme.useThemeStore.getState().preference;
  resetTheme = () => theme.switchTheme({ to: 'dark' });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  resetTheme();
  stubStoryInvoke({ open_privacy_settings: () => null, voice_engine_warm: () => undefined });
  store.setState({ sessions: [A, B], currentSessionId: A.id });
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
  readonly status?: 'running' | 'done' | 'failed';
};

const seedTurn = ({ id, said, items, status = 'done' }: SeedParams): void => {
  const entry = turnEntryOf({
    id,
    said,
    source: 'typed',
    outcome: 'Answered',
    status,
    steps: [],
    createdAt: new Date().toISOString(),
    languages: ['en'],
    items,
  });
  store.setState((state) => ({
    voiceTurns: { ...state.voiceTurns, [id]: entry },
    voiceTurnIds: [id, ...state.voiceTurnIds],
  }));
};

const field = (): HTMLTextAreaElement => {
  const found = screen.getByRole('textbox', { name: `Talk to ${ASSISTANT_NAME}` });
  if (!(found instanceof HTMLTextAreaElement)) {
    throw new Error('the composer is not a text area');
  }
  return found;
};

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

const pinned = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-voice-card="pinned"]');

describe('the Goodboy pane in the dock', () => {
  it('teaches what works by area, and a click fills the composer and runs nothing', () => {
    render(<AssistantPane onClose={() => undefined} />);

    const empty = screen.getByTestId('assistant-empty');
    const counts = [...empty.querySelectorAll('p.justify-between span:last-child')].map((node) =>
      Number(node.textContent),
    );
    expect(counts.length).toBeGreaterThan(0);
    expect(counts.every((count) => count > 0)).toBe(true);

    const phrase = within(empty).getAllByRole('button')[0];
    if (phrase === undefined) {
      throw new Error('no example phrase');
    }
    fireEvent.click(phrase);

    expect(field().value).toBe((phrase.textContent ?? '').replace(/[“”]/g, ''));
    expect(store.getState().voicePlan).toBeNull();
    expect(store.getState().voiceTurnIds).toEqual([]);
  });

  it('shows a typed phrase as your turn, then its step and the end line', async () => {
    render(<AssistantPane onClose={() => undefined} />);

    typeAndSend({ text: 'switch to light theme' });

    await waitFor(() => expect(themeOf()).toBe('light'));
    const turn = await screen.findByTestId('ask-turn');
    within(turn).getByText('switch to light theme');
    within(turn).getByText('Typed');
    await waitFor(() => expect(document.querySelector('[data-voice-step="done"]')).not.toBeNull());
    expect(document.querySelector('[data-assistant-end]')).not.toBeNull();
    expect(field().value).toBe('');
  });

  it('groups reads under one disclosure and says when a read was outside text', () => {
    seedTurn({
      id: 'turn-reads',
      said: 'is the pull request of payments-api green',
      items: [
        {
          kind: 'read',
          tool: 'look.pullRequest',
          label: 'Checks of #318',
          concluded: 'Checks of #318: 6 passed, none running',
          isUntrusted: false,
        },
        {
          kind: 'read',
          tool: 'look.log',
          label: 'Lint log of #318',
          concluded: 'Lint log of #318: clean',
          isUntrusted: true,
        },
        { kind: 'answer', markdown: 'Yes, **all 6 checks passed**.', refs: [], asOf: null },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const toggle = screen.getByRole('button', { name: /Looked at 2 things/ });
    expect(screen.queryByText(/6 passed, none running/)).toBeNull();
    fireEvent.click(toggle);
    screen.getByText('Checks of #318: 6 passed, none running');
    screen.getByText(/Read outside text: Lint log of #318\. Every change now asks first\./);
    screen.getByText('all 6 checks passed');
  });

  it('pins a confirm above the composer and Enter runs the step', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const block = required({ value: pinned(), name: 'the pinned block' });
    within(block).getByText('Step 1 waits for your yes');
    const composer = screen.getByTestId('assistant-composer');
    expect(block.compareDocumentPosition(composer) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(kit.log).toEqual([]);

    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });

    await waitFor(() => expect(kit.log).toEqual([`send:${B.id}`]));
    await waitFor(() => expect(pinned()).toBeNull());
  });

  it('does not confirm with Enter while you type in the composer', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<AssistantPane onClose={() => undefined} />);
    act(() => field().focus());

    fireEvent.keyDown(field(), { key: 'Enter' });

    expect(kit.log).toEqual([]);
    expect(store.getState().voicePlan?.status).toBe('needs');
  });

  it('cancels the pinned confirm with Esc and skips the rest', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      utterance: 'send then mark',
      ports: kit.ports,
      steps: [
        { commandId: 'test.send', args: { sessionId: B.id } },
        { commandId: 'test.mark', args: { sessionId: B.id } },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    expect(kit.log).toEqual([]);
    await waitFor(() => expect(pinned()).toBeNull());
  });

  it('picks an option with the number key, keeps the pick with a check, and runs it', async () => {
    seedTurn({
      id: 'turn-choice',
      said: 'cambia tema',
      items: [
        {
          kind: 'choice',
          question: 'Which theme?',
          options: ['switch to dark theme', 'switch to light theme'],
          picked: null,
        },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);
    const block = required({ value: pinned(), name: 'the pinned block' });
    within(block).getByRole('option', { name: /switch to light theme/ });

    fireEvent.keyDown(window, { key: '2', code: 'Digit2' });

    await waitFor(() => expect(themeOf()).toBe('light'));
    await waitFor(() => {
      const picked = store.getState().voiceTurns['turn-choice']?.items[0];
      expect(picked?.kind === 'choice' ? picked.picked : null).toBe(1);
    });
    await waitFor(() => expect(pinned()).toBeNull());
  });

  it('shows why a step failed, offers Retry, and runs it again', async () => {
    const kit = voiceTestKit({ store });
    kit.failNext({ times: 1 });
    await store.getState().startPlan({
      utterance: 'flake',
      ports: kit.ports,
      steps: [{ commandId: 'test.flaky', args: { sessionId: B.id } }],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const row = required({
      value: document.querySelector<HTMLElement>('[data-voice-step="failed"]'),
      name: 'the failed step',
    });
    within(row).getByText('The host said no.');

    fireEvent.click(within(row).getByRole('button', { name: NAMES.retryVoiceStep }));

    await waitFor(() => expect(document.querySelector('[data-voice-step="done"]')).not.toBeNull());
    expect(document.querySelector('[data-voice-step="failed"]')).toBeNull();
  });

  it('undoes one step from its row and shows what came back', async () => {
    render(<AssistantPane onClose={() => undefined} />);
    typeAndSend({ text: 'switch to light theme' });
    await waitFor(() => expect(themeOf()).toBe('light'));
    const row = await waitFor(() =>
      required({
        value: document.querySelector<HTMLElement>('[data-voice-step="done"]'),
        name: 'the done step',
      }),
    );

    fireEvent.click(within(row).getByRole('button', { name: NAMES.undoVoiceCommand }));

    await waitFor(() => expect(themeOf()).toBe('dark'));
    await waitFor(() =>
      expect(document.querySelector('[data-voice-step="undone"]')).not.toBeNull(),
    );
    const undone = required({
      value: document.querySelector<HTMLElement>('[data-voice-step="undone"]'),
      name: 'the undone step',
    });
    within(undone).getByText('Theme restored');
  });

  it('names its controls for a screen reader', () => {
    render(<AssistantPane onClose={() => undefined} />);

    screen.getByRole('heading', { name: ASSISTANT_NAME });
    screen.getByRole('textbox', { name: `Talk to ${ASSISTANT_NAME}` });
    screen.getByRole('button', { name: NAMES.holdToTalk });
    screen.getByRole('button', { name: /^Model for Goodboy:/ });
  });
});
