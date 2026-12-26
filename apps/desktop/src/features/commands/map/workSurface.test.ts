const dbSpies = vi.hoisted(() => ({
  deleteReminder: vi.fn(async () => true),
  insertReminderEntry: vi.fn(async () => undefined),
  snoozeReminder: vi.fn(async () => true),
  replaceReminderSchedule: vi.fn(async () => true),
  editReminderText: vi.fn(async () => true),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../store/storyHarness')).dbModuleMock(dbSpies),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type ReminderEntry,
  type ReminderId,
  type Session,
  type WorkspaceId,
} from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { paymentsApi } from '../../workspace/testing/sessionColumn';
import {
  replaySessionOf,
  seedReplayRequests,
  seedReplaySession,
} from '../../../store/slices/session-view/testing/attentionReplay.fixtures';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

type RunParams = {
  readonly step: PlanInputStep;
};

const kitOf = () => {
  const kit = voiceTestKit({ store });
  return { ...kit, ports: { ...kit.ports, commands: [...commandMap, ...kit.ports.commands] } };
};

const runStep = async ({ step }: RunParams) => {
  const kit = kitOf();
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return { step: store.getState().voicePlan?.steps[0], kit };
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

const stepNow = () => store.getState().voicePlan?.steps[0];

describe('doneLane.archiveAll', () => {
  let done: Session;
  let building: Session;
  let archived: string[];
  let restored: string[];

  beforeEach(async () => {
    await resetStoryStore();
    archived = [];
    restored = [];
    done = seedReplaySession({ store, session: replaySessionOf({ goal: 'Retry webhooks' }) });
    building = seedReplaySession({
      store,
      session: replaySessionOf({ goal: 'Check webhook signatures' }),
    });
    seedReplayRequests({
      store,
      session: done,
      requests: [{ host: 'github', project: paymentsApi, state: 'merged', number: 318 }],
    });
    store.setState({
      sessions: [done, building],
      workspaces: [aWorkspace({ id: done.workspaceId, name: 'Northwind' })],
      bulkArchiveTask: async (ids) => {
        archived.push(...ids);
        return { succeeded: [...ids], failed: [] };
      },
      bulkUnarchiveTask: async (ids) => {
        restored.push(...ids);
        return { succeeded: [...ids], failed: [] };
      },
    });
  });

  const archiveStep: PlanInputStep = {
    commandId: 'doneLane.archiveAll',
    args: { workspace: 'ws' },
  };

  const stepFor = (): PlanInputStep => ({
    ...archiveStep,
    args: { workspace: done.workspaceId },
  });

  it('shows a card with the count, archives nothing before yes, then only the done session', async () => {
    const { step } = await runStep({ step: stepFor() });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Archive all 1 done session in Northwind');
    expect(archived).toEqual([]);

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(archived).toEqual([done.id]);
    expect(archived).not.toContain(building.id);
  });

  it('archives nothing when the plan is cancelled', async () => {
    await runStep({ step: stepFor() });

    await store.getState().cancelPlan({ planId: planId() });

    expect(archived).toEqual([]);
  });

  it('refuses the yes when the done lane changed after the card', async () => {
    await runStep({ step: stepFor() });
    seedReplayRequests({
      store,
      session: building,
      requests: [{ host: 'github', project: paymentsApi, state: 'merged', number: 319 }],
    });

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(archived).toEqual([]);
    expect(stepNow()?.status).toBe('failed');
  });

  it('undoes through the history by restoring the same sessions', async () => {
    const { kit } = await runStep({ step: stepFor() });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    const isUndone = await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: kit.ports,
    });

    expect(isUndone).toBe(true);
    expect(restored).toEqual([done.id]);
  });

  it('fails in plain words and asks again on retry when the archive did not land', async () => {
    store.setState({
      bulkArchiveTask: async (ids) => ({ succeeded: [], failed: [...ids] }),
    });
    await runStep({ step: stepFor() });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(stepNow()?.status).toBe('failed');

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(stepNow()?.pending?.kind).toBe('confirm');
  });
});

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });

const lineOf = (): ReminderEntry => ({
  id: brandId<ReminderId>({ value: 'line-robin' }),
  workspaceId: NORTHWIND,
  kind: 'todo',
  text: 'Call Robin Hale',
  body: '',
  trigger: 'none',
  dueAt: null,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  repeatRule: null,
  createdAt: 1,
});

describe('the capture line commands', () => {
  beforeEach(async () => {
    await resetStoryStore();
    vi.clearAllMocks();
    store.setState({ currentWorkspaceId: NORTHWIND, captureEntries: [lineOf()] });
  });

  it('asks before deleting, deletes nothing before yes, then deletes the named line', async () => {
    const { step } = await runStep({
      step: { commandId: 'captureLine.delete', args: { line: 'line-robin' } },
    });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Delete "Call Robin Hale"');
    expect(dbSpies.deleteReminder).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(dbSpies.deleteReminder).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: NORTHWIND, reminderId: 'line-robin' }),
    );
  });

  it('deletes nothing when the plan is cancelled', async () => {
    await runStep({ step: { commandId: 'captureLine.delete', args: { line: 'line-robin' } } });

    await store.getState().cancelPlan({ planId: planId() });

    expect(dbSpies.deleteReminder).not.toHaveBeenCalled();
  });

  it('stops the repeat of the named line at once, and keeps its next date', async () => {
    const dueAt = Date.now() + 86_400_000;
    store.setState({
      captureEntries: [
        { ...lineOf(), kind: 'reminder', trigger: 'time', dueAt, repeatRule: 'day@540' },
      ],
    });
    dbSpies.replaceReminderSchedule.mockResolvedValueOnce(true);
    const { step } = await runStep({
      step: { commandId: 'captureLine.stopRepeat', args: { line: 'line-robin' } },
    });

    expect(step?.describe).toBe('Stop repeating "Call Robin Hale"');
    expect(stepNow()?.status).toBe('done');
    expect(store.getState().captureEntries[0]).toMatchObject({ dueAt, repeatRule: null });
  });

  it('undoes a delete by putting the same line back', async () => {
    const { kit } = await runStep({
      step: { commandId: 'captureLine.delete', args: { line: 'line-robin' } },
    });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: kit.ports,
    });

    expect(dbSpies.insertReminderEntry).toHaveBeenCalledWith(
      expect.objectContaining({ entry: expect.objectContaining({ id: 'line-robin' }) }),
    );
  });

  it('snoozes until the day you said, also when the next working morning is later', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 25, 16) });
    try {
      const { step } = await runStep({
        step: { commandId: 'reminder.snoozeTomorrow', args: { reminder: 'line-robin' } },
      });

      expect(step?.describe).toBe('Snooze until tomorrow the reminder "Call Robin Hale"');
      expect(stepNow()?.status).toBe('done');
      expect(dbSpies.snoozeReminder).toHaveBeenCalledWith(
        expect.objectContaining({ snoozedUntil: new Date(2026, 11, 26, 9).getTime() }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('snoozes the named line at once and undoes it from the history', async () => {
    const { kit } = await runStep({
      step: { commandId: 'reminder.snoozeHour', args: { reminder: 'line-robin' } },
    });

    expect(stepNow()?.status).toBe('done');
    expect(dbSpies.snoozeReminder).toHaveBeenCalledTimes(1);

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: kit.ports,
    });

    expect(dbSpies.snoozeReminder).toHaveBeenCalledTimes(2);
  });

  it('edits the text and the hour of the named line in one go, and undoes both', async () => {
    const { kit } = await runStep({
      step: {
        commandId: 'captureLine.edit',
        args: { line: 'line-robin', text: 'Call Mara Ilic at three' },
      },
    });

    const [edited] = store.getState().captureEntries;
    expect(edited?.text).toBe('Call Mara Ilic');
    expect(new Date(edited?.dueAt ?? 0).getHours()).toBe(15);
    expect(dbSpies.editReminderText).toHaveBeenCalledTimes(1);

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: kit.ports,
    });

    expect(store.getState().captureEntries[0]?.text).toBe('Call Robin Hale');
  });

  it('fails in plain words when the edit does not land, and leaves the text as it was', async () => {
    dbSpies.editReminderText.mockResolvedValueOnce(false);

    await runStep({
      step: { commandId: 'captureLine.edit', args: { line: 'line-robin', text: 'Call Acme' } },
    });

    expect(stepNow()?.status).toBe('failed');
    expect(store.getState().captureEntries[0]?.text).toBe('Call Robin Hale');
  });
});
