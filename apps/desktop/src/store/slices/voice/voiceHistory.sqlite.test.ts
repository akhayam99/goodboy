vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { listVoiceHistory } from '@goodboy/db/voice-history';
import { aSession } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Retry webhooks without double credit' });

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let themeOf: () => string;
let resetTheme: () => void;
let archived: string[];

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
  archived = [];
  store.setState({
    sessions: [A, B],
    currentSessionId: A.id,
    bulkArchiveTask: async (ids) => {
      archived.push(...ids);
      return { succeeded: [...ids], failed: [] };
    },
  });
  const base = voiceTestKit({ store, names: { webhook: B.id } });
  kit = { ...base, ports: { ...base.ports, commands: [...commandMap, ...base.ports.commands] } };
});

const savedRows = () => listVoiceHistory({ db: storySqlite() });

const restart = async (): Promise<void> => {
  store.setState({ voiceHistory: [], voicePlan: null, undoStack: [] });
  await store.getState().loadVoiceHistory();
};

const lightTheme = { commandId: 'theme.set', args: { theme: 'light' } };
const archiveWebhooks = {
  commandId: 'session.archive',
  args: { session: { spoken: 'webhook' } },
};

describe('voice history in the database', () => {
  it('saves one row per command with its words, language, steps and undo call', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'switch to light theme',
      language: null,
      source: 'typed',
      ports: kit.ports,
      steps: [lightTheme],
    });

    const [row] = await savedRows();
    expect(row).toMatchObject({
      id: planId,
      said: 'switch to light theme',
      source: 'typed',
      status: 'done',
      outcome: 'Switched to the light theme',
    });
    expect(row?.steps[0]?.inverse).toEqual({ commandId: 'theme.set', args: { theme: 'dark' } });
  });

  it('survives a store reload and still undoes a theme switch from the saved inverse', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'passa al tema chiaro',
      language: 'it',
      source: 'voice',
      ports: kit.ports,
      steps: [lightTheme],
    });
    await restart();

    const [entry] = store.getState().voiceHistory;
    expect(entry?.said).toBe('passa al tema chiaro');
    expect(entry?.language).toBe('it');
    expect(entry?.steps[0]?.undoId).toBeNull();

    const isUndone = await store.getState().undoHistoryEntry({ entryId: planId, ports: kit.ports });

    expect(isUndone).toBe(true);
    expect(themeOf()).toBe('dark');
    expect((await savedRows())[0]?.status).toBe('undone');
  });

  it('keeps no undo after a restart for a step whose undo lived only in the session', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'archive the webhook session',
      ports: kit.ports,
      steps: [archiveWebhooks],
    });
    expect(store.getState().voiceHistory[0]?.steps[0]?.undoId).not.toBeNull();
    await restart();

    const isUndone = await store.getState().undoHistoryEntry({ entryId: planId, ports: kit.ports });

    expect(isUndone).toBe(false);
    expect(store.getState().voiceHistory[0]?.status).toBe('done');
  });

  it('reads a command still running when the app quit as stopped', async () => {
    const run = store.getState().startPlan({
      utterance: 'hold the webhook session',
      ports: kit.ports,
      steps: [{ commandId: 'test.hold', args: { sessionId: B.id } }],
    });
    await vi.waitFor(() => expect(kit.log).toEqual([`hold:start:${B.id}`]));
    expect((await savedRows())[0]?.status).toBe('running');

    await restart();

    expect(store.getState().voiceHistory[0]?.status).toBe('stopped');
    expect(store.getState().voiceHistory[0]?.outcome).toBe('Stopped when the app quit');
    kit.release();
    await run;
  });

  it('writes nothing done for a step that failed', async () => {
    kit.failNext({ times: 1 });
    await store.getState().startPlan({
      utterance: 'flake',
      ports: kit.ports,
      steps: [{ commandId: 'test.flaky', args: { sessionId: B.id } }],
    });

    const [row] = await savedRows();
    expect(row?.status).toBe('failed');
    expect(row?.steps.map((step) => step.status)).toEqual(['failed']);
    expect(row?.outcome).toBe('Stopped at step 1: the host said no');
  });

  it('keeps the old history and shows the error when the save fails', async () => {
    injectDbFault({ match: /INSERT INTO voice_history/ });

    await store.getState().startPlan({
      utterance: 'switch to light theme',
      ports: kit.ports,
      steps: [lightTheme],
    });

    expect(store.getState().notifications.at(-1)?.title).toBe("Couldn't save the voice command");
    expect(store.getState().voiceHistory.map((entry) => entry.status)).toEqual(['done']);
  });
});

describe('a said or typed command', () => {
  it('records words no command matches as not understood, and runs nothing', async () => {
    const verdict = await store.getState().submitUtterance({
      text: '  sing me a song  ',
      language: 'en',
      source: 'voice',
      ports: kit.ports,
    });

    expect(verdict).toBe('notUnderstood');
    expect(store.getState().voiceHeard?.verdict).toBe('notUnderstood');
    expect(store.getState().voicePlan).toBeNull();
    const [row] = await savedRows();
    expect(row).toMatchObject({ said: 'sing me a song', status: 'failed', steps: [] });
    expect(row?.outcome).toBe('No command matches these words');
    expect(kit.log).toEqual([]);
  });

  it('runs the steps the words map to, under the source and language it was said in', async () => {
    const understand = vi.fn(async () => [lightTheme]);

    const verdict = await store.getState().submitUtterance({
      text: 'schermo chiaro adesso',
      language: 'it',
      source: 'voice',
      ports: { ...kit.ports, understand },
    });

    expect(verdict).toBe('planned');
    expect(understand).toHaveBeenCalledWith({ text: 'schermo chiaro adesso', language: 'it' });
    expect(themeOf()).toBe('light');
    expect(store.getState().voiceHistory[0]).toMatchObject({ source: 'voice', language: 'it' });
  });

  it('says nothing for empty words', async () => {
    const verdict = await store.getState().submitUtterance({
      text: '   ',
      language: null,
      source: 'typed',
      ports: kit.ports,
    });

    expect(verdict).toBe('empty');
    expect(await savedRows()).toEqual([]);
  });

  it('cancels a plan waiting on a confirm when new words arrive', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'send to the webhook session',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });
    expect(store.getState().voicePlan?.status).toBe('needs');

    await store.getState().submitUtterance({
      text: 'never mind',
      language: 'en',
      source: 'typed',
      ports: kit.ports,
    });

    const rows = await savedRows();
    expect(rows.find((row) => row.id === planId)?.status).toBe('cancelled');
    expect(kit.log).toEqual([]);
  });

  it('retries a stopped command by sending the same words again', async () => {
    const understand = vi.fn(async () => [lightTheme]);
    const ports = { ...kit.ports, understand };
    const run = store.getState().startPlan({
      utterance: 'switch to light theme',
      source: 'typed',
      ports: kit.ports,
      steps: [{ commandId: 'test.hold', args: { sessionId: B.id } }],
    });
    await vi.waitFor(() => expect(kit.log).toHaveLength(1));
    const planId = store.getState().voicePlan?.id ?? '';
    await restart();

    await store.getState().retryHistoryEntry({ entryId: planId, ports });

    expect(understand).toHaveBeenCalledWith({ text: 'switch to light theme', language: null });
    expect(themeOf()).toBe('light');
    kit.release();
    await run;
  });
});

describe('what the mic heard', () => {
  it('shows the committed words and a pending count, for its own capture only', () => {
    store.getState().voiceListen({ captureId: 'voice-capture-1' });
    store.getState().voiceHearPartial({
      captureId: 'voice-capture-9',
      committed: 'archive everything',
      pendingWords: 0,
      language: 'en',
    });
    store.getState().voiceHearPartial({
      captureId: 'voice-capture-1',
      committed: 'apri la sessione del',
      pendingWords: 2,
      language: 'it',
    });

    expect(store.getState().voiceHeard).toMatchObject({
      said: 'apri la sessione del',
      pendingWords: 2,
      verdict: 'listening',
    });
    expect(store.getState().voiceMic).toBe('listening');
    expect(store.getState().voiceLanguage.detected).toBe('it');
  });

  it('forgets the words on Esc and puts the mic back to ready', () => {
    store.getState().voiceListen({ captureId: 'voice-capture-2' });

    store.getState().voiceForgetHeard();

    expect(store.getState().voiceHeard).toBeNull();
    expect(store.getState().voiceMic).toBe('ready');
  });
});
