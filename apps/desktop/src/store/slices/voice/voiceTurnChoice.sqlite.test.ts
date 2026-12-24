vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { aSession } from '@goodboy/types/testing';
import type { VoiceTurnItem } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import { seedUnderstand } from '../../../features/voice/seedUnderstand';
import { hearTranscript } from '../../../features/voice/hearTranscript';
import { pumpSpoken } from '../../../features/voice/listening/pumpSpoken';
import { turnEntryOf } from '../../../features/voice/turnEntryOf';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let themeOf: () => string;
let resetTheme: () => void;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
  const theme = await import('../../../shared/lib/theme');
  themeOf = () => theme.useThemeStore.getState().preference;
  resetTheme = () => theme.switchTheme({ to: 'dark' });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  resetTheme();
  stubStoryInvoke({ voice_engine_warm: () => undefined });
  store.setState({ sessions: [A], currentSessionId: A.id });
  const base = voiceTestKit({ store });
  kit = {
    ...base,
    ports: {
      ...base.ports,
      commands: [...commandMap, ...base.ports.commands],
      understand: seedUnderstand,
      resolveArgs: resolveSpokenArgs,
    },
  };
  await storySqlite().execute(
    'INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [kit.ports.readWorkspace(), 'Harborline', 'harborline', 1, 1],
  );
});

type SeedParams = {
  readonly id: string;
  readonly createdAt: string;
  readonly askedAt?: number;
};

const OPTIONS = ['switch to dark theme', 'switch to light theme'];

const choiceOf = ({ askedAt }: Pick<SeedParams, 'askedAt'>): ReadonlyArray<VoiceTurnItem> => [
  {
    kind: 'choice',
    question: 'Which theme?',
    options: OPTIONS,
    picked: null,
    ...(askedAt === undefined ? {} : { askedAt }),
  },
];

const seed = ({ id, createdAt, askedAt }: SeedParams): void => {
  const entry = turnEntryOf({
    id,
    said: 'cambia tema',
    source: 'typed',
    outcome: 'Asked which theme',
    status: 'done',
    steps: [],
    createdAt,
    items: choiceOf({ askedAt }),
  });
  store.setState((state) => ({
    voiceTurns: {
      ...state.voiceTurns,
      [id]: { ...entry, workspaceId: askedAt === undefined ? entry.workspaceId : A.workspaceId },
    },
    voiceTurnIds: [id, ...state.voiceTurnIds],
  }));
};

const pickedOf = ({ id }: { readonly id: string }): number | null => {
  const item = store.getState().voiceTurns[id]?.items[0];
  return item?.kind === 'choice' ? item.picked : null;
};

describe('picking an option of a choice', () => {
  it('keeps the phrase spoken when the option was picked by voice', async () => {
    seed({ id: 'turn', createdAt: '2026-12-18T10:00:00.000Z' });

    await store
      .getState()
      .pickTurnChoice({ turnId: 'turn', optionIndex: 1, source: 'voice', ports: kit.ports });

    expect(store.getState().voiceHeard?.source).toBe('voice');
  });

  it('marks the pick on the turn it names and runs the option as a typed phrase', async () => {
    seed({ id: 'older', createdAt: '2026-12-18T10:00:00.000Z' });
    seed({ id: 'newer', createdAt: '2026-12-18T11:00:00.000Z' });

    const isStarted = await store
      .getState()
      .pickTurnChoice({ turnId: 'older', optionIndex: 1, ports: kit.ports });

    expect(isStarted).toBe(true);
    expect(pickedOf({ id: 'older' })).toBe(1);
    expect(pickedOf({ id: 'newer' })).toBeNull();
    expect(themeOf()).toBe('light');
    expect(
      Object.values(store.getState().voiceTurns).some(
        (turn) => turn.said === 'switch to light theme' && turn.source === 'typed',
      ),
    ).toBe(true);
  });

  it('keeps the choice open and runs nothing when the save fails, then works on retry', async () => {
    seed({ id: 'turn', createdAt: '2026-12-18T10:00:00.000Z' });
    injectDbFault({ match: /INSERT INTO voice_turns/ });

    const isFirstStarted = await store
      .getState()
      .pickTurnChoice({ turnId: 'turn', optionIndex: 1, ports: kit.ports });

    expect(isFirstStarted).toBe(false);
    expect(pickedOf({ id: 'turn' })).toBeNull();
    expect(themeOf()).toBe('dark');
    await vi.waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe("Couldn't save the voice command"),
    );

    const isRetried = await store
      .getState()
      .pickTurnChoice({ turnId: 'turn', optionIndex: 1, ports: kit.ports });

    expect(isRetried).toBe(true);
    expect(pickedOf({ id: 'turn' })).toBe(1);
    expect(themeOf()).toBe('light');
  });

  it('picks nothing for a turn it does not hold or an option that is not there', async () => {
    seed({ id: 'turn', createdAt: '2026-12-18T10:00:00.000Z' });

    const isMissingTurn = await store
      .getState()
      .pickTurnChoice({ turnId: 'gone', optionIndex: 0, ports: kit.ports });
    const isMissingOption = await store
      .getState()
      .pickTurnChoice({ turnId: 'turn', optionIndex: 5, ports: kit.ports });

    expect(isMissingTurn).toBe(false);
    expect(isMissingOption).toBe(false);
    expect(pickedOf({ id: 'turn' })).toBeNull();
  });

  it('never confirms a waiting step with an option the model called yes', async () => {
    const waiting = {
      ...turnEntryOf({
        id: 'turn',
        said: 'cambia tema',
        source: 'typed',
        outcome: 'Asked which theme',
        status: 'done',
        steps: [],
        createdAt: '2026-12-18T10:00:00.000Z',
        items: choiceOf({}),
      }),
    };
    const items = waiting.items.map((item) =>
      item.kind === 'choice' ? { ...item, options: ['yes', 'no'], steps: [] } : item,
    );
    await store.getState().startPlan({
      utterance: 'send it',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: {}, resolved: { sessionId: A.id } }],
    });
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('needs');
    store.setState((state) => ({
      voiceTurns: { ...state.voiceTurns, turn: { ...waiting, items } },
      voiceTurnIds: ['turn', ...state.voiceTurnIds],
    }));

    await store.getState().pickTurnChoice({ turnId: 'turn', optionIndex: 0, ports: kit.ports });

    expect(kit.log).toEqual([]);
  });

  it('picks once: a second pick on the same choice does nothing', async () => {
    seed({ id: 'turn', createdAt: '2026-12-18T10:00:00.000Z' });
    await store.getState().pickTurnChoice({ turnId: 'turn', optionIndex: 1, ports: kit.ports });

    const isAgain = await store
      .getState()
      .pickTurnChoice({ turnId: 'turn', optionIndex: 0, ports: kit.ports });

    expect(isAgain).toBe(false);
    expect(pickedOf({ id: 'turn' })).toBe(1);
  });
});

describe('undoing one step of a turn', () => {
  it('undoes only the step it names and leaves the others done', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'light then dark',
      source: 'typed',
      ports: kit.ports,
      steps: [
        { commandId: 'theme.set', args: { theme: 'light' } },
        { commandId: 'theme.set', args: { theme: 'dark' } },
      ],
    });
    expect(themeOf()).toBe('dark');

    const isUndone = await store
      .getState()
      .undoHistoryEntry({ entryId: planId, ports: kit.ports, stepIndex: 1 });

    expect(isUndone).toBe(true);
    const steps = store.getState().voiceTurns[planId]?.steps.map((step) => step.status);
    expect(steps).toEqual(['done', 'undone']);
    expect(themeOf()).toBe('light');
  });
});

type SayParams = {
  readonly startedAtMs: number;
};

const holdSecond = ({ startedAtMs }: SayParams): Promise<void> => {
  store.getState().voiceListen({ captureId: 'cap', startedAtMs });
  return hearTranscript({
    transcript: {
      captureId: 'cap',
      committed: 'the second one',
      pendingWords: '',
      language: 'en',
      isFinal: true,
    },
    getState: store.getState,
    loadPorts: () => Promise.resolve(kit.ports),
  });
};

const listenSecond = ({ startedAtMs }: SayParams): Promise<void> => {
  store.setState({
    voiceSpoken: [
      {
        id: `phrase-${startedAtMs}`,
        said: 'the second one',
        pendingWords: '',
        language: 'en',
        workspaceId: A.workspaceId,
        isFinal: true,
        startedAtMs,
        workingHeardId: null,
      },
    ],
  });
  return pumpSpoken({ getState: store.getState, loadPorts: () => Promise.resolve(kit.ports) });
};

describe('an answer begun before the question', () => {
  it.each([
    ['a hold', holdSecond],
    ['an open microphone', listenSecond],
  ])('picks nothing from %s, and the next one picks', async (_, say) => {
    const askedAt = Date.now();
    seed({ id: 'turn', createdAt: new Date(askedAt).toISOString(), askedAt });
    const pickTurnChoice = vi.spyOn(store.getState(), 'pickTurnChoice');

    await say({ startedAtMs: askedAt - 1 });
    await vi.waitFor(() => expect(store.getState().voiceHeard?.verdict).toBe('planned'));

    expect(pickTurnChoice).not.toHaveBeenCalled();
    expect(pickedOf({ id: 'turn' })).toBeNull();
    expect(themeOf()).toBe('dark');

    await say({ startedAtMs: askedAt + 1 });
    await vi.waitFor(() => expect(pickedOf({ id: 'turn' })).toBe(1));
    await vi.waitFor(() => expect(themeOf()).toBe('light'));
  });
});
