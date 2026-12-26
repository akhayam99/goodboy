vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
const db = vi.hoisted(() => ({
  insertReminderEntry: vi.fn(async (_params: unknown) => undefined),
  deleteReminder: vi.fn(async (_params: unknown) => true),
}));

vi.mock('@goodboy/db', async () =>
  (await import('../../../store/storyHarness')).dbModuleMock({
    insertReminderEntry: db.insertReminderEntry,
    deleteReminder: db.deleteReminder,
  }),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { matchFastLane } from '../fastLane/matchFastLane';
import type { PlanInputStep } from '../plan';
import { resolveSpokenArgs } from '../resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.clearAllMocks();
  db.insertReminderEntry.mockResolvedValue(undefined);
  db.deleteReminder.mockResolvedValue(true);
  store.setState({
    currentWorkspaceId: HARBORLINE,
    workspaces: [
      aWorkspace({ id: HARBORLINE, name: 'Harborline' }),
      aWorkspace({ id: NORTHWIND, name: 'Northwind' }),
    ],
    captureEntries: [],
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

describe('reminder.create', () => {
  it('saves a timed reminder in the named workspace, never the current one', async () => {
    const step = await runStep({
      step: {
        commandId: 'reminder.create',
        args: { text: 'call Robin tomorrow at 9', workspace: NORTHWIND },
      },
    });

    expect(step?.status).toBe('done');
    expect(db.insertReminderEntry).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        entry: expect.objectContaining({
          workspaceId: NORTHWIND,
          kind: 'reminder',
          trigger: 'time',
          dueAt: expect.any(Number),
        }),
      }),
    );
  });

  it.each([
    ['ricordami alle tre di chiamare Robin', 15, 0, 'chiamare Robin'],
    ['remind me at three to call Robin', 15, 0, 'call Robin'],
    ['remind me at 4:30 pm to call Robin', 16, 30, 'call Robin'],
    ['ricordami alle 16:30 di chiamare Robin', 16, 30, 'chiamare Robin'],
    ['metti un promemoria alle tre di chiamare Robin', 15, 0, 'chiamare Robin'],
  ])('%s keeps the hour from the phrase to the saved row', async (said, hour, minute, text) => {
    vi.useFakeTimers({ now: new Date(2026, 11, 15, 10, 0), toFake: ['Date'] });
    const verdict = matchFastLane({ text: said, commands: commandMap });
    const steps = verdict.kind === 'match' ? verdict.groups[0] : undefined;
    const kit = voiceTestKit({ store, extra: commandMap });

    await store.getState().startPlan({
      utterance: said,
      ports: { ...kit.ports, resolveArgs: resolveSpokenArgs },
      steps: steps ?? [],
    });

    expect(db.insertReminderEntry).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        entry: expect.objectContaining({
          kind: 'reminder',
          dueAt: new Date(2026, 11, 15, hour, minute).getTime(),
        }),
      }),
    );
    expect(store.getState().captureEntries[0]?.text).toBe(text);
    vi.useRealTimers();
  });

  it('refuses an empty phrase and writes nothing', async () => {
    const step = await runStep({
      step: { commandId: 'reminder.create', args: { text: '  ', workspace: HARBORLINE } },
    });

    expect(step?.status).toBe('failed');
    expect(db.insertReminderEntry).not.toHaveBeenCalled();
  });

  it('keeps the list unchanged when the save fails, and saves on the retry', async () => {
    db.insertReminderEntry.mockRejectedValueOnce(new Error('db down'));

    const failed = await runStep({
      step: {
        commandId: 'reminder.create',
        args: { text: 'check the payments-api deploy tomorrow at 9', workspace: HARBORLINE },
      },
    });

    expect(failed?.status).toBe('failed');
    expect(store.getState().captureEntries).toEqual([]);

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(store.getState().captureEntries).toHaveLength(1);
    expect(db.insertReminderEntry).toHaveBeenCalledTimes(2);
  });

  it('says the day it will ring on, so a wrong one is heard at once', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 15, 10, 0), toFake: ['Date'] });
    try {
      const step = await runStep({
        step: {
          commandId: 'reminder.create',
          args: { text: 'send the invoices on 4th February', workspace: HARBORLINE },
        },
      });

      expect(step?.describe).toBe(
        'Set a reminder "send the invoices on 4th February" for Thursday, February 4, 2027',
      );
      expect(store.getState().captureEntries[0]?.dueAt).toBe(new Date(2027, 1, 4, 9, 0).getTime());
    } finally {
      vi.useRealTimers();
    }
  });

  it('undoes by deleting exactly the reminder it created', async () => {
    const step = await runStep({
      step: {
        commandId: 'reminder.create',
        args: { text: 'call Robin tomorrow at 9', workspace: HARBORLINE },
      },
    });
    const created = store.getState().captureEntries[0];

    const entry = voiceTurnListOf({ state: store.getState() })[0];
    const isUndone = await store.getState().undoHistoryEntry({
      entryId: entry?.id ?? '',
      ports: voiceTestKit({ store, extra: commandMap }).ports,
    });

    expect(step?.status).toBe('done');
    expect(isUndone).toBe(true);
    expect(db.deleteReminder).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: HARBORLINE, reminderId: created?.id }),
    );
  });
});
