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
import { saveVoiceWatch } from '@goodboy/db/voice-watches';
import {
  brandId,
  type VoiceTurnItem,
  type VoiceTurnPlace,
  type VoiceWatchRecord,
  type WorkspaceId,
} from '@goodboy/types';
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
import { shortcutKeysOf } from '../../../../shared/keyboard/shortcutKeysOf';
import type { VoiceHistoryStepEntry } from '../../../../store/slices/voice/state';
import { turnEntryOf } from '../../turnEntryOf';
import { openFocusRef } from '../../openFocusRef';
import { CONFIRM_EXPIRED } from '../../confirmExpired';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { checkVoiceWatches } from '../../watch/checkVoiceWatches';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { renderRegisteredDrawer } from '../../../../app/components/renderRegisteredDrawer';
import { LISTEN_NOTES } from '../../listening/listenNotes';
import { EMPTY_EXAMPLES } from '../../emptyExamples';
import { resolveSpokenArgs } from '../../../commands/resolve/resolveSpokenArgs';
import { AssistantPane } from './index';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ workspaceId: A.workspaceId, goal: 'Retry the webhook in payments-api' });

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
  readonly status?: 'running' | 'done' | 'failed' | 'cancelled';
  readonly place?: VoiceTurnPlace;
  readonly workspaceId?: string | null;
  readonly steps?: ReadonlyArray<VoiceHistoryStepEntry>;
};

const seedTurn = ({
  id,
  said,
  items,
  status = 'done',
  place = { label: '', refs: [] },
  workspaceId = A.workspaceId,
  steps = [],
}: SeedParams): void => {
  const entry = turnEntryOf({
    id,
    said,
    source: 'typed',
    outcome: 'Answered',
    status,
    steps,
    createdAt: new Date().toISOString(),
    languages: ['en'],
    items,
    place,
    workspaceId,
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

const asked = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-voice-card="message"]');

describe('the Goodboy pane in the dock', () => {
  it('shows one sentence and four plain examples, with no counts and no line on the keys', () => {
    render(<AssistantPane onClose={() => undefined} />);

    const empty = screen.getByTestId('assistant-empty');
    const rows = within(empty).getAllByRole('button');
    expect(rows.map((row) => row.textContent)).toEqual([...EMPTY_EXAMPLES]);
    expect(empty.querySelectorAll('p')).toHaveLength(1);
    expect(empty.textContent).not.toMatch(/\d/);
    expect(empty.textContent).not.toContain('microphone');
  });

  it('shows the same empty chat narrow and wide', () => {
    render(<AssistantPane onClose={() => undefined} />);
    const narrow = screen.getByTestId('assistant-empty').textContent;

    act(() => store.getState().maximizeDock({ kind: 'assistant' }));

    expect(screen.getByTestId('assistant-empty').textContent).toBe(narrow);
    expect(within(screen.getByTestId('assistant-empty')).getAllByRole('button')).toHaveLength(4);
  });

  it('fills the composer on a click of an example and runs nothing', () => {
    render(<AssistantPane onClose={() => undefined} />);

    const empty = screen.getByTestId('assistant-empty');
    const phrase = within(empty).getAllByRole('button')[0];
    if (phrase === undefined) {
      throw new Error('no example phrase');
    }
    fireEvent.click(phrase);

    expect(field().value).toBe((phrase.textContent ?? '').replace(/[“”]/g, ''));
    expect(store.getState().voicePlan).toBeNull();
    expect(store.getState().voiceTurnIds).toEqual([]);
  });

  it('shows a typed phrase as your turn, then its step as one line', async () => {
    render(<AssistantPane onClose={() => undefined} />);

    typeAndSend({ text: 'switch to light theme' });

    await waitFor(() => expect(themeOf()).toBe('light'));
    const turn = await screen.findByTestId('ask-turn');
    within(turn).getByText('switch to light theme');
    expect(within(turn).queryByText('Typed')).toBeNull();
    await waitFor(() => expect(document.querySelector('[data-voice-step="done"]')).not.toBeNull());
    expect(document.querySelector('[data-assistant-end]')).toBeNull();
    expect(field().value).toBe('');
  });

  it('shows one quiet line while it works, then drops it and says in plain words what it read', () => {
    const reads: ReadonlyArray<VoiceTurnItem> = [
      {
        kind: 'read',
        tool: 'look.pullRequest',
        label: 'Checks of #318',
        concluded: 'Checks of #318: 6 passed, none running',
        isUntrusted: false,
      },
      {
        kind: 'read',
        tool: 'look.checkLog',
        label: 'Lint log of #318',
        concluded: 'Lint log of #318: clean',
        isUntrusted: true,
      },
    ];
    seedTurn({
      id: 'turn-working',
      said: 'is the pull request of payments-api green',
      status: 'running',
      items: reads,
    });
    seedTurn({
      id: 'turn-reads',
      said: 'and the lint',
      items: [
        ...reads,
        { kind: 'answer', markdown: 'Yes, **all 6 checks passed**.', refs: [], asOf: null },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const lines = document.querySelectorAll('[data-assistant-working]');
    expect(lines).toHaveLength(1);
    expect(lines[0]?.textContent).toMatch(/Looking at lint log of #318$/);
    expect(screen.queryByText(/Looked at/)).toBeNull();
    expect(screen.queryByText(/6 passed, none running/)).toBeNull();
    screen.getByText('all 6 checks passed');
    const readLines = document.querySelectorAll('[data-assistant-read]');
    expect(readLines).toHaveLength(2);
    expect(readLines[0]?.textContent).toBe('Read the check log');
    expect(screen.queryByText(/asks first/)).toBeNull();
  });

  it('asks a confirm in the thread with one filled button, and Enter runs the step', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const block = required({ value: asked(), name: 'the confirm message' });
    expect(block.closest('[data-testid="ask-thread"]')).not.toBeNull();
    expect(screen.queryByText('Step 1 waits for your yes')).toBeNull();
    within(block).getByRole('button', { name: NAMES.cancelVoiceSteps });
    expect(within(block).getAllByRole('button')).toHaveLength(2);
    expect(kit.log).toEqual([]);

    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });

    await waitFor(() => expect(kit.log).toEqual([`send:${B.id}`]));
    await waitFor(() => expect(asked()).toBeNull());
    expect(document.querySelector('[data-assistant-asked]')).toBeNull();
    expect(document.querySelectorAll('[data-voice-step]')).toHaveLength(1);
    expect(document.querySelector('[data-voice-step="done"]')).not.toBeNull();
  });

  it('runs the step from a click on its button and keeps the sentence without buttons', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<AssistantPane onClose={() => undefined} />);
    const block = required({ value: asked(), name: 'the confirm message' });
    const [filled] = within(block).getAllByRole('button');

    fireEvent.click(required({ value: filled ?? null, name: 'the filled button' }));

    await waitFor(() => expect(kit.log).toEqual([`send:${B.id}`]));
    await waitFor(() => expect(asked()).toBeNull());
    expect(document.querySelector('[data-assistant-asked]')).toBeNull();
    const row = required({
      value: document.querySelector<HTMLElement>('[data-voice-step="done"]'),
      name: 'the one row',
    });
    expect(
      within(row)
        .queryAllByRole('button')
        .every((button) => button.textContent === 'Undo'),
    ).toBe(true);
  });

  it('keeps the sentence after Cancel, with no buttons and nothing run', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<AssistantPane onClose={() => undefined} />);

    fireEvent.click(screen.getByRole('button', { name: NAMES.cancelVoiceSteps }));

    await waitFor(() => expect(asked()).toBeNull());
    expect(kit.log).toEqual([]);
    expect(document.querySelector('[data-assistant-asked]')).toBeNull();
    expect(document.querySelectorAll('[data-voice-step]')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: NAMES.cancelVoiceSteps })).toBeNull();
  });

  it('keeps a due watch behind the confirm, says so, and runs it after the yes', async () => {
    await storySqlite().execute(
      `INSERT INTO voice_turns (id, workspace_id, origin, source, said, languages, place, status, outcome, is_tainted, steps, items, created_at, updated_at)
       VALUES ('turn-earlier', ?, 'user', 'typed', 'earlier', '[]', '{"label":"","refs":[]}', 'done', 'done', 0, '[]', '[]', 1, 1)`,
      [A.workspaceId],
    );
    const watch: VoiceWatchRecord = {
      id: 'w-due',
      turnId: 'turn-earlier',
      workspaceId: A.workspaceId,
      condition: {
        kind: 'prMerged',
        ref: { kind: 'pullRequest', id: 'payments-api#57', label: '#57' },
        expectedSha: null,
      },
      thenStep: null,
      state: 'waiting',
      expiresAt: new Date(Date.now() - 1000).toISOString(),
      createdAt: new Date(Date.now() - 60_000).toISOString(),
    };
    await saveVoiceWatch({ db: storySqlite(), record: watch });
    store.setState({ voiceWatches: { 'w-due': watch }, hasVoiceWatchesLoaded: true });
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<AssistantPane onClose={() => undefined} />);

    within(required({ value: asked(), name: 'the message' })).getByText('1 more waiting');
    const held = await checkVoiceWatches({ get: store.getState })({
      ports: kit.ports,
      now: Date.now(),
    });
    expect(held).toEqual([]);
    expect(store.getState().voiceWatches['w-due']?.state).toBe('waiting');

    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });
    await waitFor(() => expect(kit.log).toEqual([`send:${B.id}`]));
    await waitFor(() => expect(asked()).toBeNull());

    const lines = await checkVoiceWatches({ get: store.getState })({
      ports: kit.ports,
      now: Date.now(),
    });
    expect(lines.length).toBe(1);
    expect(store.getState().voiceWatches['w-due']?.state).toBe('expired');
  });

  it('shows the Goodboy pane for an old Ask cell that has no session', async () => {
    render(
      renderRegisteredDrawer({
        drawer: { kind: 'ask', sessionId: null, payload: null },
        closeDrawer: () => undefined,
        openDrawer: () => undefined,
      }),
    );

    await waitFor(() => expect(field()).toBeTruthy());
  });

  it('does not confirm with Enter while you type in the composer', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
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

  it('cancels the confirm with Esc and skips the rest', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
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
    await waitFor(() => expect(asked()).toBeNull());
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
    const block = required({ value: asked(), name: 'the message' });
    within(block).getByRole('option', { name: /switch to light theme/ });

    fireEvent.keyDown(window, { key: '2', code: 'Digit2' });

    await waitFor(() => expect(themeOf()).toBe('light'));
    await waitFor(() => {
      const picked = store.getState().voiceTurns['turn-choice']?.items[0];
      expect(picked?.kind === 'choice' ? picked.picked : null).toBe(1);
    });
    await waitFor(() => expect(asked()).toBeNull());
  });

  it('asks an open question once, in the thread, and keeps it in the thread once picked', () => {
    const question = {
      kind: 'choice',
      question: 'Which theme?',
      options: ['switch to dark theme', 'switch to light theme'],
      picked: null,
    } as const;
    seedTurn({ id: 'turn-open', said: 'cambia tema', items: [question] });
    render(<AssistantPane onClose={() => undefined} />);

    expect(screen.getAllByText('Which theme?')).toHaveLength(1);
    within(required({ value: asked(), name: 'the message' })).getByText('Which theme?');

    act(() => seedTurn({ id: 'turn-newer', said: 'altro', items: [{ kind: 'end', text: 'Ok' }] }));

    expect(asked()).toBeNull();
    screen.getByText('Which theme?');
  });

  it('shows only the open question of the workspace on screen, and its number key too', () => {
    const pickTurnChoice = vi.fn(async () => true);
    const other = brandId<WorkspaceId>({ value: 'workspace-northwind' });
    store.setState({ pickTurnChoice });
    seedTurn({
      id: 'turn-elsewhere',
      said: 'apri la sessione dei retry',
      workspaceId: other,
      items: [
        {
          kind: 'choice',
          question: 'Which session of Northwind?',
          options: ['Fix retry backoff', 'Retry queue cleanup'],
          picked: null,
        },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    expect(asked()).toBeNull();
    fireEvent.keyDown(window, { key: '1', code: 'Digit1' });
    expect(pickTurnChoice).not.toHaveBeenCalled();

    act(() => store.setState({ currentSessionId: null, currentWorkspaceId: other }));

    within(required({ value: asked(), name: 'the message' })).getByText(
      'Which session of Northwind?',
    );
    fireEvent.keyDown(window, { key: '1', code: 'Digit1' });
    expect(pickTurnChoice).toHaveBeenCalledTimes(1);
  });

  it('takes a waiting confirm off the screen when you leave its workspace', async () => {
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: A.id } }],
      workspaceId: A.workspaceId,
    });
    render(<AssistantPane onClose={() => undefined} />);
    expect(asked()).not.toBeNull();

    act(() =>
      store.setState({
        currentSessionId: null,
        currentWorkspaceId: brandId<WorkspaceId>({ value: 'workspace-northwind' }),
      }),
    );

    expect(asked()).toBeNull();
    const verdict = await store
      .getState()
      .runControl({ control: { kind: 'confirm', index: null }, said: 'yes', ports: kit.ports });
    expect(verdict).toBe('none');
    expect(kit.log).toEqual([]);
  });

  it('hides Ask again on an expired step when an earlier step is done', async () => {
    const kit = voiceTestKit({ store });
    const planId = await store.getState().startPlan({
      utterance: 'mark it, then send it',
      ports: kit.ports,
      steps: [
        { commandId: 'test.mark', args: { sessionId: A.id } },
        { commandId: 'test.send', args: { sessionId: A.id } },
      ],
      workspaceId: A.workspaceId,
    });
    await store.getState().cancelPlan({ planId, reason: CONFIRM_EXPIRED });
    render(<AssistantPane onClose={() => undefined} />);

    expect(document.querySelector('[data-voice-step="done"]')).not.toBeNull();
    expect(screen.queryByText('Ask again')).toBeNull();
  });

  it('marks a turn that stopped apart from one that worked', () => {
    seedTurn({
      id: 'turn-stopped',
      said: 'mergia la 318',
      status: 'cancelled',
      items: [{ kind: 'end', text: 'Cancelled.' }],
    });
    seedTurn({ id: 'turn-ok', said: 'apri', items: [{ kind: 'end', text: 'Opened' }] });
    render(<AssistantPane onClose={() => undefined} />);

    const looks = [...document.querySelectorAll('[data-assistant-end]')].map((node) =>
      node.getAttribute('data-assistant-end'),
    );
    expect(looks.sort()).toEqual(['done', 'stopped']);
  });

  it('shows your words with no tag, no time and no copy icon', () => {
    seedTurn({ id: 'turn-typed', said: 'apri', items: [{ kind: 'end', text: 'Opened' }] });
    render(<AssistantPane onClose={() => undefined} />);

    const bubble = required({
      value: document.querySelector<HTMLElement>('[data-assistant-user] [data-chat-message]'),
      name: 'your bubble',
    });
    expect(screen.queryByText('Typed')).toBeNull();
    expect(screen.queryByText('EN')).toBeNull();
    expect(bubble.parentElement?.textContent).toBe('apri');
    expect(screen.queryByRole('button', { name: /copy message/i })).toBeNull();
  });

  it('offers Copy from the right-click menu of your bubble', async () => {
    seedTurn({ id: 'turn-copy', said: 'apri', items: [{ kind: 'end', text: 'Opened' }] });
    render(
      <ObjectMenuProvider>
        <AssistantPane onClose={() => undefined} />
      </ObjectMenuProvider>,
    );
    const bubble = required({
      value: document.querySelector<HTMLElement>('[data-assistant-user] [data-chat-message]'),
      name: 'your bubble',
    });

    fireEvent.contextMenu(bubble);

    await screen.findByRole('menuitem', { name: /Copy message/ });
  });

  it('shows what it did as one line with Undo, and several changes with one Undo all', () => {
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
    expect(within(many).getAllByText('Undo')).toHaveLength(2);
    const firstLines = within(many)
      .getAllByText('Undo')
      .map((button) => button.closest('[data-step-action]'));
    expect(firstLines.every((slot) => slot !== null)).toBe(true);
    expect(firstLines.every((slot) => slot?.parentElement?.tagName === 'LI')).toBe(true);
    expect(within(many).getAllByText('Undo all')).toHaveLength(1);
    within(many).getByText('Archived Per-tenant limits');
  });

  it('shows why a step failed, offers Retry, and runs it again', async () => {
    const kit = voiceTestKit({ store });
    kit.failNext({ times: 1 });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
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

  it.each([
    ['a step refused for missing words', {}, 'A value for goal is missing.'],
    ['a step that asks to say more', { goal: ' ' }, 'Say what the session is for.'],
  ])('shows why on %s and offers no Retry, which could never work', async (_name, args, why) => {
    const kit = voiceTestKit({
      store,
      extra: (await import('../../../commands/map/commandMap')).COMMAND_MAP,
    });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
      utterance: 'start a session',
      ports: { ...kit.ports, resolveArgs: resolveSpokenArgs },
      steps: [{ commandId: 'session.start', args }],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const row = required({
      value: document.querySelector<HTMLElement>('[data-voice-step="failed"]'),
      name: 'the failed step',
    });
    within(row).getByText(why);
    expect(screen.queryByRole('button', { name: NAMES.retryVoiceStep })).toBeNull();
    expect(screen.queryByRole('button', { name: NAMES.retryVoiceCommand })).toBeNull();
  });

  it('offers Retry on a phrase no model answered, and says it again', async () => {
    seedTurn({
      id: 'turn-silent',
      said: 'switch to light theme',
      status: 'failed',
      items: [{ kind: 'end', text: "Couldn't plan these words: no model answered in time." }],
    });
    store.setState({
      voiceHeard: {
        id: 'turn-silent',
        captureId: null,
        source: 'typed',
        language: 'en',
        said: 'switch to light theme',
        pendingWords: '',
        verdict: 'failed',
        error: "Couldn't plan these words: no model answered in time.",
      },
    });
    render(<AssistantPane onClose={() => undefined} />);
    screen.getByText("Couldn't plan these words: no model answered in time.");

    fireEvent.click(screen.getByRole('button', { name: NAMES.retryVoiceCommand }));

    await waitFor(() => expect(themeOf()).toBe('light'));
    expect(screen.queryByRole('button', { name: NAMES.retryVoiceCommand })).toBeNull();
  });

  it('says who is out, keeps the raw text behind Details and offers the sign-in', () => {
    const line = "Codex isn't signed in.";
    seedTurn({
      id: 'turn-out',
      said: 'switch to light theme',
      status: 'failed',
      items: [{ kind: 'end', text: line }],
    });
    store.setState({
      voiceHeard: {
        id: 'turn-out',
        captureId: null,
        source: 'typed',
        language: 'en',
        said: 'switch to light theme',
        pendingWords: '',
        verdict: 'failed',
        error: line,
        failure: {
          providerId: 'codex',
          cause: { kind: 'authentication' },
          line,
          detail: 'unexpected status 401 Unauthorized',
        },
      },
    });
    render(<AssistantPane onClose={() => undefined} />);

    screen.getByText(line);
    screen.getByRole('button', { name: 'Sign in to Codex' });
    screen.getByRole('button', { name: NAMES.retryVoiceCommand });
    expect(screen.queryByText(/401 Unauthorized/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    screen.getByText(/401 Unauthorized/);
  });

  it('shows in one quiet line which provider stood in', () => {
    seedTurn({
      id: 'turn-stand-in',
      said: 'what runs now',
      items: [
        { kind: 'standIn', text: 'Codex is at its limit until 16:00. Claude answered.' },
        { kind: 'answer', markdown: 'Two agents run.', refs: [], asOf: null },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    screen.getByText('Codex is at its limit until 16:00. Claude answered.');
    screen.getByText('Two agents run.');
  });

  it('draws no bubble while nothing is heard, then the words heard as plain text', () => {
    render(<AssistantPane onClose={() => undefined} />);
    act(() => store.getState().voiceListen({ captureId: 'capture-live' }));

    expect(document.querySelector('[data-assistant-live]')).toBeNull();

    act(() =>
      store.getState().voiceHearPartial({
        captureId: 'capture-live',
        committed: 'apri la',
        pendingWords: 'sessione di',
        language: 'it',
      }),
    );
    const live = required({
      value: document.querySelector<HTMLElement>('[data-assistant-live]'),
      name: 'the live turn',
    });
    expect(live.textContent).toBe('apri la sessione di');
    expect(live.querySelector('[data-heard-firm]')?.textContent).toBe('apri la');
    expect(live.querySelector('[data-heard-unsure]')?.textContent).toBe(' sessione di');

    act(() =>
      store.getState().voiceHearPartial({
        captureId: 'capture-live',
        committed: 'apri la sessione di',
        pendingWords: 'ledger-core',
        language: 'it',
      }),
    );
    expect(live.textContent).toBe('apri la sessione di ledger-core');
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
    screen.getByRole('button', { name: new RegExp(`^${NAMES.startListening}`) });
    screen.getByRole('button', { name: /^Model for Goodboy:/ });
  });
});

describe('the wide chat', () => {
  it('widens to the reading column from the head and narrows back', () => {
    render(<AssistantPane onClose={() => undefined} />);

    fireEvent.click(screen.getByRole('button', { name: 'Widen the chat' }));

    expect(store.getState().maximizedDock).toBe('assistant');
    fireEvent.click(screen.getByRole('button', { name: 'Narrow the chat' }));
    expect(store.getState().maximizedDock).toBeNull();
    screen.getByRole('button', { name: 'Widen the chat' });
  });

  it('narrows when a row opens a session, so the session is not hidden behind it', () => {
    store.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null });
    store.getState().maximizeDock({ kind: 'assistant' });

    act(() => openFocusRef({ ref: { kind: 'session', id: B.id, label: B.goal } }));

    expect(store.getState().maximizedDock).toBeNull();
    expect(store.getState().currentSessionId).toBe(B.id);
  });

  it('keeps the chat wide when its own place is opened', () => {
    store.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null });
    store.getState().maximizeDock({ kind: 'assistant' });

    act(() => openFocusRef({ ref: { kind: 'place', id: 'voice', label: 'Goodboy' } }));

    expect(store.getState().maximizedDock).toBe('assistant');
  });

  it('opens the same chat, wide, from the Voice destination', async () => {
    const { openDestination } = await import('../../../../shared/navigation/openDestination');

    act(() => openDestination({ id: 'voice' }));

    expect(store.getState().drawer?.kind).toBe('assistant');
    expect(store.getState().maximizedDock).toBe('assistant');
    expect(store.getState().appStudio).toBeNull();
  });
});

describe('Goodboy follows you', () => {
  it('keeps the composer text when the pane closes and opens again', () => {
    const first = render(<AssistantPane onClose={() => undefined} />);
    fireEvent.change(field(), { target: { value: 'what needs me' } });
    first.unmount();

    render(<AssistantPane onClose={() => undefined} />);

    expect(field().value).toBe('what needs me');
  });

  it('names the pane Goodboy with the Experimental chip and no place line', () => {
    render(<AssistantPane onClose={() => undefined} />);

    screen.getByRole('heading', { name: ASSISTANT_NAME });
    screen.getByText('Experimental');
    expect(screen.queryByText(A.goal)).toBeNull();
  });

  it('shows no place line under your words', () => {
    const board = {
      label: 'Board · Harborline',
      refs: [{ kind: 'place', id: 'board', label: 'Board · Harborline' }],
    };
    seedTurn({ id: 'turn-one', said: 'what needs me', items: [], place: board });
    render(<AssistantPane onClose={() => undefined} />);

    screen.getByText('what needs me');
    expect(document.querySelector('[data-assistant-place]')).toBeNull();
  });

  it('lists the turns of this workspace and hides the old rows with no workspace', () => {
    store.setState({ currentWorkspaceId: A.workspaceId });
    seedTurn({ id: 'turn-here', said: 'say here', items: [], workspaceId: A.workspaceId });
    seedTurn({ id: 'turn-old', said: 'say old', items: [], workspaceId: null });
    seedTurn({ id: 'turn-other', said: 'say elsewhere', items: [], workspaceId: 'ws-northwind' });
    render(<AssistantPane onClose={() => undefined} />);

    screen.getByText('say here');
    expect(screen.queryByText('say old')).toBeNull();
    expect(screen.queryByText('say elsewhere')).toBeNull();
    expect(store.getState().voiceTurns['turn-old']).toBeDefined();
  });

  it('offers Ask about this session after a code question answered in a session', () => {
    seedTurn({
      id: 'turn-code',
      said: 'why does the retry loop sleep twice',
      items: [{ kind: 'answer', markdown: 'It sleeps in both layers.', refs: [], asOf: null }],
      place: { label: B.goal, refs: [{ kind: 'session', id: B.id, label: B.goal }] },
    });
    render(<AssistantPane onClose={() => undefined} />);

    fireEvent.click(screen.getByRole('button', { name: 'Ask about this session' }));

    expect(store.getState().drawer).toMatchObject({ kind: 'ask', sessionId: B.id });
    expect(store.getState().askDrafts[`${B.id}:new`]).toBe('why does the retry loop sleep twice');
  });

  it('offers no handoff for an answer that came from reading the app', () => {
    seedTurn({
      id: 'turn-app',
      said: 'what needs me',
      items: [
        {
          kind: 'read',
          tool: 'look.needsYou',
          label: 'Needs you',
          concluded: 'Two items',
          isUntrusted: false,
        },
        { kind: 'answer', markdown: 'Two items.', refs: [], asOf: null },
      ],
      place: { label: B.goal, refs: [{ kind: 'session', id: B.id, label: B.goal }] },
    });
    render(<AssistantPane onClose={() => undefined} />);

    expect(screen.queryByRole('button', { name: 'Ask about this session' })).toBeNull();
  });

  it('shows the sessions of an answer as rows with their state, and a click opens one', () => {
    seedTurn({
      id: 'turn-rows',
      said: 'what is running',
      items: [
        {
          kind: 'answer',
          markdown: 'Two sessions need a look.',
          refs: [
            { kind: 'session', id: B.id, label: B.goal },
            { kind: 'session', id: 'session-retired', label: 'Retire the legacy export' },
          ],
          asOf: null,
        },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const rows = [...document.querySelectorAll<HTMLElement>('[data-assistant-ref]')];
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toMatch(
      new RegExp(`^${B.goal}(Needs you|Running|In review|Open|Done) · .+ ago$`),
    );
    expect(rows[1]?.textContent).toBe('Retire the legacy export');

    fireEvent.click(required({ value: rows[0] ?? null, name: 'the first row' }));

    expect(store.getState().currentSessionId).toBe(B.id);
  });

  it('opens a handle that is not a session from the answer chips', () => {
    seedTurn({
      id: 'turn-chips',
      said: 'what is on today',
      items: [
        {
          kind: 'answer',
          markdown: 'One meeting.',
          refs: [{ kind: 'meeting', id: 'meeting-standup', label: 'Standup' }],
          asOf: null,
        },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open Standup' }));

    expect(store.getState().appStudio?.kind).toBe('calendar');
  });

  it('runs the chosen step of a choice without a new phrase', async () => {
    seedTurn({
      id: 'turn-step',
      said: 'cambia tema',
      items: [
        {
          kind: 'choice',
          question: 'Which theme?',
          options: ['Dark', 'Light'],
          picked: null,
          steps: [
            { commandId: 'theme.set', args: { theme: 'dark' } },
            { commandId: 'theme.set', args: { theme: 'light' } },
          ],
        },
      ],
    });
    const submit = vi.fn(async () => 'planned' as const);
    store.setState({ submitUtterance: submit });
    render(<AssistantPane onClose={() => undefined} />);

    fireEvent.click(screen.getByRole('option', { name: /Light/ }));

    await waitFor(() => expect(themeOf()).toBe('light'));
    expect(submit).not.toHaveBeenCalled();
  });
});

describe('the chat while it listens', () => {
  const LISTEN = 'voice-listen-1';

  const listenOn = (): void => {
    act(() => {
      store.getState().voiceListenBegin({ token: 'token-1', windowLabel: 'main' });
      store.getState().voiceListenOpen({ token: 'token-1', listenId: LISTEN });
    });
  };

  const spokenOf = ({ said, isFinal }: { readonly said: string; readonly isFinal: boolean }) => ({
    id: 'voice-phrase-1-1',
    said,
    pendingWords: '',
    language: 'en',
    workspaceId: A.workspaceId,
    isFinal,
    startedAtMs: 0,
    workingHeardId: null,
  });

  it('shows the words in one bubble on the right as they are said', () => {
    render(<AssistantPane onClose={() => undefined} />);
    listenOn();

    act(() =>
      store.getState().voiceSpokenHear({ spoken: spokenOf({ said: 'which', isFinal: false }) }),
    );
    act(() =>
      store
        .getState()
        .voiceSpokenHear({ spoken: spokenOf({ said: 'which sessions wait', isFinal: false }) }),
    );

    const bubbles = document.querySelectorAll('[data-assistant-spoken]');
    expect(bubbles).toHaveLength(1);
    expect(bubbles[0]?.getAttribute('data-assistant-spoken')).toBe('arriving');
    expect(document.querySelector('[data-testid="assistant-empty"]')).toBeNull();
  });

  it('the box says it listens, says when it is paused, and reads as before when off', () => {
    render(<AssistantPane onClose={() => undefined} />);
    const off = field().placeholder;
    expect(off).toContain(`Tell or ask ${ASSISTANT_NAME}.`);

    listenOn();
    expect(field().placeholder).toBe('Listening. Speak, or type here.');

    act(() => store.getState().voiceListenAway({ token: 'token-1', isAway: true }));
    expect(field().placeholder).toBe('Paused while another app is in front.');

    act(() => store.getState().voiceListenEnd({ note: null }));
    expect(field().placeholder).toBe(off);
  });

  it('Esc cancels a step that waits first, then turns the microphone off', async () => {
    stubStoryInvoke({ voice_listen_stop: () => null, voice_engine_warm: () => undefined });
    const kit = voiceTestKit({ store });
    await store.getState().startPlan({
      workspaceId: A.workspaceId,
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    render(<AssistantPane onClose={() => undefined} />);
    listenOn();

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    expect(store.getState().voiceListening).not.toBeNull();

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(store.getState().voiceListening).toBeNull();
  });

  it('Esc turns the microphone off first and leaves the chat open', () => {
    stubStoryInvoke({ voice_listen_stop: () => null, voice_engine_warm: () => undefined });
    const onClose = vi.fn();
    render(<AssistantPane onClose={onClose} />);
    listenOn();

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    expect(store.getState().voiceListening).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(store.getState().voiceListenNote).toBeNull();

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('says in one quiet line that it stopped after a quiet minute', () => {
    render(<AssistantPane onClose={() => undefined} />);
    listenOn();

    act(() =>
      store.getState().voiceListenEnd({ note: { text: LISTEN_NOTES.quiet, isFault: false } }),
    );

    const line = screen.getByText('Stopped listening after a quiet minute.');
    expect(line.getAttribute('role')).toBe('status');
    expect(document.querySelectorAll('[data-listen-note]')).toHaveLength(1);
  });

  it('drops the stopped line when the next message goes out', async () => {
    render(<AssistantPane onClose={() => undefined} />);
    act(() =>
      store.getState().voiceListenEnd({ note: { text: LISTEN_NOTES.quiet, isFault: false } }),
    );

    typeAndSend({ text: 'show me the board' });

    await waitFor(() => expect(document.querySelector('[data-listen-note]')).toBeNull());
  });
});
