vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSession } from '@goodboy/types/testing';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { commandFromStoreWrite } from '../../../features/commands/wrap/commandFromStoreWrite';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import { voiceTurnListOf } from '../../../features/voice/voiceTurnListOf';

const A = aSession({ goal: 'Refund the duplicate payout' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let archived: string[];
let restored: string[];
let restoreFails: number;
let isRestoreEmpty: boolean;
let themeOf: () => string;
let restoreTheme: () => void;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
  const theme = await import('../../../shared/lib/theme');
  themeOf = () => theme.useThemeStore.getState().preference;
  restoreTheme = () => theme.switchTheme({ to: 'dark' });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  restoreTheme();
  archived = [];
  restored = [];
  restoreFails = 0;
  isRestoreEmpty = false;
  store.setState({
    sessions: [A, B],
    currentSessionId: A.id,
    bulkArchiveTask: async (ids) => {
      archived.push(...ids);
      return { succeeded: [...ids], failed: [] };
    },
    bulkUnarchiveTask: async (ids) => {
      if (restoreFails > 0) {
        restoreFails -= 1;
        throw new Error('disk busy');
      }
      if (isRestoreEmpty) {
        return { succeeded: [], failed: [...ids] };
      }
      restored.push(...ids);
      return { succeeded: [...ids], failed: [] };
    },
  });
  kit = voiceTestKit({ store, names: { webhook: B.id } });
  kit = { ...kit, ports: { ...kit.ports, commands: [...commandMap, ...kit.ports.commands] } };
});

const planOf = () => store.getState().voicePlan;

const archiveStep = { commandId: 'session.archive', args: { session: { spoken: 'webhook' } } };

describe('undo of a step through the history', () => {
  it('restores what an archive changed, from the entry, and marks entry and step undone', async () => {
    await store.getState().startPlan({
      utterance: 'archive the webhook session',
      ports: kit.ports,
      steps: [archiveStep],
    });
    const [entry] = voiceTurnListOf({ state: store.getState() });
    expect(archived).toEqual([B.id]);
    expect(entry?.steps[0]?.undoId).not.toBeNull();

    const isUndone = await store
      .getState()
      .undoHistoryEntry({ entryId: entry?.id ?? '', ports: kit.ports });

    expect(isUndone).toBe(true);
    expect(restored).toEqual([B.id]);
    expect(voiceTurnListOf({ state: store.getState() })[0]?.status).toBe('undone');
    expect(planOf()?.steps[0]?.status).toBe('undone');
  });

  it('undoes a theme switch with the inverse command and the value it had before', async () => {
    await store.getState().startPlan({
      utterance: 'switch to the light theme',
      ports: kit.ports,
      steps: [{ commandId: 'theme.set', args: { theme: 'light' } }],
    });
    expect(themeOf()).toBe('light');

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: kit.ports,
    });

    expect(themeOf()).toBe('dark');
  });

  it('keeps the entry undoable when the undo failed on an uncertain write, and works on the next try', async () => {
    await store.getState().startPlan({
      utterance: 'archive the webhook session',
      ports: kit.ports,
      steps: [archiveStep],
    });
    const entryId = voiceTurnListOf({ state: store.getState() })[0]?.id ?? '';
    restoreFails = 1;

    const isFirstUndone = await store.getState().undoHistoryEntry({ entryId, ports: kit.ports });
    const isSecondUndone = await store.getState().undoHistoryEntry({ entryId, ports: kit.ports });

    expect(isFirstUndone).toBe(false);
    expect(isSecondUndone).toBe(true);
    expect(voiceTurnListOf({ state: store.getState() })[0]?.status).toBe('undone');
    expect(restored).toEqual([B.id]);
  });

  it('drops the Undo from the entry when the state moved on and nothing can be undone', async () => {
    await store.getState().startPlan({
      utterance: 'archive the webhook session',
      ports: kit.ports,
      steps: [archiveStep],
    });
    const entryId = voiceTurnListOf({ state: store.getState() })[0]?.id ?? '';
    isRestoreEmpty = true;

    const isUndone = await store.getState().undoHistoryEntry({ entryId, ports: kit.ports });

    expect(isUndone).toBe(false);
    expect(voiceTurnListOf({ state: store.getState() })[0]?.status).toBe('done');
    expect(voiceTurnListOf({ state: store.getState() })[0]?.steps[0]?.undoId).toBeNull();
  });

  it('undoes the step that landed while a later step of the same plan failed', async () => {
    kit.failNext({ times: 1 });
    await store.getState().startPlan({
      utterance: 'switch theme then flake',
      ports: kit.ports,
      steps: [
        { commandId: 'theme.set', args: { theme: 'light' } },
        { commandId: 'test.flaky', args: { sessionId: B.id } },
      ],
    });
    const done = voiceTurnListOf({ state: store.getState() }).find((entry) =>
      entry.steps.some((step) => step.commandId === 'theme.set'),
    );

    await store.getState().undoHistoryEntry({ entryId: done?.id ?? '', ports: kit.ports });

    expect(planOf()?.steps.map((step) => step.status)).toEqual(['undone', 'failed']);
    expect(themeOf()).toBe('dark');
  });

  it('refuses to undo an entry that failed or was already undone', async () => {
    kit.failNext({ times: 1 });
    await store.getState().startPlan({
      utterance: 'flake',
      ports: kit.ports,
      steps: [{ commandId: 'test.flaky', args: { sessionId: B.id } }],
    });

    const isUndone = await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: kit.ports,
    });

    expect(isUndone).toBe(false);
  });
});

describe('the toast undo of a step', () => {
  type PushParams = {
    readonly count: number;
  };

  const pushing = ({ count }: PushParams): AnyVoiceCommand =>
    commandFromStoreWrite<{ readonly sessionId: string }>({
      command: {
        id: 'test.recordUndo',
        phrases: { it: [], en: [] },
        area: 'test',
        page: 'anywhere',
        args: { sessionId: { kind: 'session' } },
        effect: 'write',
        risk: 'act',
        undo: 'toast',
        pre: () => null,
        describe: () => 'Change something',
        run: async () => {
          for (let index = 0; index < count; index += 1) {
            store.getState().undoable({
              message: `Change ${index}`,
              isSilent: true,
              conflictMessage: 'Nope.',
              undo: async () => true,
            });
          }
          return { isOk: true, touched: [] };
        },
      },
    });

  const runWith = async ({ count }: PushParams): Promise<void> => {
    await store.getState().startPlan({
      utterance: 'change',
      ports: { ...kit.ports, commands: [...kit.ports.commands, pushing({ count })] },
      steps: [{ commandId: 'test.recordUndo', args: { sessionId: B.id } }],
    });
  };

  it('binds the entry the step registered when it registered exactly one', async () => {
    await runWith({ count: 1 });

    expect(voiceTurnListOf({ state: store.getState() })[0]?.steps[0]?.undoId).toBe(
      store.getState().undoStack.at(-1)?.id,
    );
  });

  it('binds nothing when two entries landed while the step ran', async () => {
    await runWith({ count: 2 });

    expect(store.getState().undoStack).toHaveLength(2);
    expect(voiceTurnListOf({ state: store.getState() })[0]?.steps[0]?.undoId).toBeNull();
    expect(planOf()?.steps[0]?.status).toBe('done');
  });
});
