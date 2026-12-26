vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as goodboyDb from '@goodboy/db';
import type { Notification, NotificationCountBucket } from '@goodboy/db';
import {
  brandId,
  type IsoDateTime,
  type MeetingId,
  type ProjectScript,
  type ProjectScriptId,
  type ReminderEntry,
  type ReminderId,
  type SessionExternalTask,
  type WorkspaceId,
} from '@goodboy/types';
import { aProject, aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { registerTerminalText } from '../../../shared/components/GenericTerminalPanel/terminalText';
import type { TerminalTab, TerminalTabId } from '../../../shared/types/terminal';
import { CALENDAR_SPAN_KEY } from '../../calendar/calendarSpanKey';
import type { MeetingState } from '../../meetings/meetingStateOf';
import { taskKeyOf } from '../../actions/kinds/task';
import type { PlanInputStep } from '../plan';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const AT = brandId<IsoDateTime>({ value: '2026-12-15T09:00:00.000Z' });
const project = aProject({ workspaceId: WORKSPACE, name: 'payments-api' });
const session = aSession({ goal: 'Retry webhooks without double credit', workspaceId: WORKSPACE });

type MeetingParams = {
  readonly id: string;
  readonly title: string;
  readonly startAt: number;
};

const meetingOf = (params: MeetingParams): MeetingState => ({
  meeting: {
    id: brandId<MeetingId>({ value: params.id }),
    sourceId: null,
    eventUid: params.id,
    occurrenceDate: params.startAt,
    titleSnapshot: params.title,
    startAt: params.startAt,
    endAt: params.startAt + 1_800_000,
    createdAt: params.startAt,
    updatedAt: params.startAt,
  },
  noteCount: 0,
  transcriptMinutes: 30,
  hasReport: false,
  isTranscribing: false,
  marks: [],
});

const standup = meetingOf({
  id: 'meeting-standup',
  title: 'Northwind standup',
  startAt: 2_000_000,
});
const review = meetingOf({ id: 'meeting-review', title: 'Acme review', startAt: 1_000_000 });

type NotificationParams = {
  readonly id: string;
  readonly title: string;
  readonly isRead: boolean;
};

const notificationOf = (params: NotificationParams): Notification => ({
  id: params.id,
  ts: AT,
  kind: 'summarizer-degraded',
  title: params.title,
  body: null,
  severity: 'error',
  sessionId: null,
  workspaceId: WORKSPACE,
  read: params.isRead,
  action: null,
  coalesceKey: null,
  actedAt: null,
});

const buildFailed = notificationOf({
  id: 'n-build',
  title: 'Build failed on ledger-core',
  isRead: false,
});
const pushFailed = notificationOf({
  id: 'n-push',
  title: 'Push failed on notify-relay',
  isRead: true,
});

type BucketParams = {
  readonly count: number;
  readonly isRead: boolean;
};

const bucketOf = (params: BucketParams): NotificationCountBucket => ({
  severity: 'error',
  kind: 'summarizer-degraded',
  hasSession: false,
  hasAction: false,
  actionKind: null,
  isActed: false,
  read: params.isRead,
  inWorkspace: true,
  count: params.count,
});

const reminder: ReminderEntry = {
  id: brandId<ReminderId>({ value: 'reminder-deploy' }),
  workspaceId: WORKSPACE,
  kind: 'reminder',
  text: 'Check the Cascadia deploy',
  body: '',
  trigger: 'time',
  dueAt: 5_000,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  repeatRule: null,
  createdAt: 1_000,
};

const script: ProjectScript = {
  id: brandId<ProjectScriptId>({ value: 'script-seed' }),
  projectId: project.id,
  name: 'seed-ledger',
  body: 'pnpm seed',
  sortOrder: 0,
  createdAt: AT,
  updatedAt: AT,
};

const task: SessionExternalTask = {
  sessionId: session.id,
  projectId: project.id,
  provider: 'linear',
  externalId: 'ext-42',
  identifier: 'HAR-42',
  url: 'https://linear.app/harborline/issue/HAR-42',
  title: 'Retry failed webhooks',
  createdAt: AT,
};

const taskKey = taskKeyOf({
  sessionId: session.id,
  provider: 'linear',
  externalId: 'ext-42',
  projectId: project.id,
  branch: null,
});

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE,
    workspaces: [aWorkspace({ id: WORKSPACE, name: 'Harborline' })],
    sessions: [session],
    projects: [project],
    meetingsList: [standup, review],
    notifications: [buildFailed, pushFailed],
    notificationCounts: [
      bucketOf({ count: 1, isRead: false }),
      bucketOf({ count: 1, isRead: true }),
    ],
    notificationScope: 'workspace',
    captureEntries: [reminder],
    projectScripts: { [WORKSPACE]: [script] },
    sessionExternalTasks: { [session.id]: [task] },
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

const confirm = async (): Promise<void> => {
  await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });
};

const cancel = async (): Promise<void> => {
  await store.getState().cancelPlan({ planId: planId() });
};

type CommandParams = {
  readonly id: string;
};

const commandOf = ({ id }: CommandParams): AnyVoiceCommand | undefined =>
  commandMap.find((command) => command.id === id);

describe('confirm commands of the work board', () => {
  it('lists every new confirm command in the confirm class', () => {
    const ids = [
      'meeting.delete',
      'meeting.merge',
      'notification.delete',
      'notifications.deleteAll',
      'savedCommand.delete',
      'task.moveTo',
      'terminalTab.sendLastOutput',
    ];
    expect(
      ids.map((id) => {
        const command = commandOf({ id });
        return command === undefined ? 'missing' : riskOf({ command });
      }),
    ).toEqual(ids.map(() => 'confirm'));
  });

  it('meeting.delete shows a card naming the meeting, deletes nothing before yes, then only that meeting', async () => {
    const deleteMeetingWithUndo = vi.fn(async () => ({ isOk: true as const, value: true }));
    store.setState({ deleteMeetingWithUndo });

    const step = await runStep({
      step: { commandId: 'meeting.delete', args: { meeting: review.meeting.id } },
    });

    expect(step?.pending).toEqual({
      kind: 'confirm',
      text: 'Delete the transcript of Acme review',
      verb: 'Delete transcript',
    });
    expect(deleteMeetingWithUndo).not.toHaveBeenCalled();

    await confirm();

    expect(deleteMeetingWithUndo).toHaveBeenCalledTimes(1);
    expect(deleteMeetingWithUndo).toHaveBeenCalledWith({
      meetingId: review.meeting.id,
      minutes: 30,
    });
  });

  it('meeting.delete cancelled writes nothing', async () => {
    const deleteMeetingWithUndo = vi.fn(async () => ({ isOk: true as const, value: true }));
    store.setState({ deleteMeetingWithUndo });
    await runStep({ step: { commandId: 'meeting.delete', args: { meeting: review.meeting.id } } });

    await cancel();

    expect(deleteMeetingWithUndo).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('skipped');
  });

  it('meeting.delete fails in plain words and keeps the meeting, then retries on the same meeting', async () => {
    store.setState({
      deleteMeetingWithUndo: vi.fn(async () => ({
        isOk: false as const,
        error: new Error('busy'),
      })),
    });
    await runStep({ step: { commandId: 'meeting.delete', args: { meeting: review.meeting.id } } });
    await confirm();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(store.getState().meetingsList?.map((entry) => entry.meeting.id)).toContain(
      review.meeting.id,
    );

    const deleteMeetingWithUndo = vi.fn(async () => ({ isOk: true as const, value: true }));
    store.setState({ deleteMeetingWithUndo });
    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });
    await confirm();

    expect(deleteMeetingWithUndo).toHaveBeenCalledWith({
      meetingId: review.meeting.id,
      minutes: 30,
    });
  });

  it('meeting.merge names both meetings, waits for yes, and cancel merges nothing', async () => {
    const step = await runStep({
      step: {
        commandId: 'meeting.merge',
        args: { meeting: standup.meeting.id, into: review.meeting.id },
      },
    });

    expect(step?.pending).toEqual({
      kind: 'confirm',
      text: 'Merge Northwind standup into Acme review',
      verb: 'Merge',
    });

    await cancel();

    expect(store.getState().meetingsList?.map((entry) => entry.meeting.id)).toEqual([
      standup.meeting.id,
      review.meeting.id,
    ]);
  });

  it('meeting.merge refuses a call that is still being transcribed', async () => {
    store.setState({ meetingsList: [{ ...standup, isTranscribing: true }, review] });

    const step = await runStep({
      step: {
        commandId: 'meeting.merge',
        args: { meeting: standup.meeting.id, into: review.meeting.id },
      },
    });

    expect(step?.status).toBe('failed');
  });

  it('notification.delete waits for yes, then dismisses exactly the named group', async () => {
    const dismissNotificationGroup = vi.fn(async () => undefined);
    store.setState({ dismissNotificationGroup });

    const step = await runStep({
      step: { commandId: 'notification.delete', args: { notification: pushFailed.id } },
    });

    expect(step?.status).toBe('needs');
    expect(dismissNotificationGroup).not.toHaveBeenCalled();

    await confirm();

    expect(dismissNotificationGroup).toHaveBeenCalledWith({ ids: [pushFailed.id] });
  });

  it('notification.delete cancelled dismisses nothing', async () => {
    const dismissNotificationGroup = vi.fn(async () => undefined);
    store.setState({ dismissNotificationGroup });
    await runStep({
      step: { commandId: 'notification.delete', args: { notification: pushFailed.id } },
    });

    await cancel();

    expect(dismissNotificationGroup).not.toHaveBeenCalled();
  });

  it('notifications.deleteAll names the count and the workspace, and clears only after yes', async () => {
    const clearNotifications = vi.fn(async () => undefined);
    store.setState({ clearNotifications });

    const step = await runStep({ step: { commandId: 'notifications.deleteAll', args: {} } });

    expect(step?.pending).toEqual({
      kind: 'confirm',
      text: 'Delete 2 notifications in Harborline, read and unread',
      verb: 'Delete all',
    });
    expect(clearNotifications).not.toHaveBeenCalled();

    await confirm();

    expect(clearNotifications).toHaveBeenCalledTimes(1);
  });

  it('notifications.deleteAll cancelled clears nothing', async () => {
    const clearNotifications = vi.fn(async () => undefined);
    store.setState({ clearNotifications });
    await runStep({ step: { commandId: 'notifications.deleteAll', args: {} } });

    await cancel();

    expect(clearNotifications).not.toHaveBeenCalled();
  });

  it('notifications.deleteAll refuses when the scope changed between the card and the yes', async () => {
    const clearNotifications = vi.fn(async () => undefined);
    store.setState({ clearNotifications });
    await runStep({ step: { commandId: 'notifications.deleteAll', args: {} } });

    store.setState({ notificationScope: 'all' });
    await confirm();

    expect(clearNotifications).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('savedCommand.delete names the command, waits for yes, then deletes it from its workspace', async () => {
    const deleteScript = vi.fn(async () => undefined);
    store.setState({ deleteScript });

    const step = await runStep({
      step: { commandId: 'savedCommand.delete', args: { script: script.id } },
    });

    expect(step?.pending).toEqual({
      kind: 'confirm',
      text: 'Delete the saved command seed-ledger',
      verb: 'Delete command',
    });
    expect(deleteScript).not.toHaveBeenCalled();

    await confirm();

    expect(deleteScript).toHaveBeenCalledWith(script.id, WORKSPACE);
  });

  it('savedCommand.delete cancelled deletes nothing', async () => {
    const deleteScript = vi.fn(async () => undefined);
    store.setState({ deleteScript });
    await runStep({ step: { commandId: 'savedCommand.delete', args: { script: script.id } } });

    await cancel();

    expect(deleteScript).not.toHaveBeenCalled();
  });

  describe('terminalTab.sendLastOutput', () => {
    const tabId = brandId<TerminalTabId>({ value: 'term-payments' });
    const agent = anAgent({ sessionId: session.id, status: 'running' });
    const tab: TerminalTab = {
      id: tabId,
      owner: { kind: 'session', sessionId: session.id },
      title: 'pnpm test',
      cwd: null,
      status: 'running',
      createdAt: 1,
    };

    beforeEach(() => {
      store.setState({
        terminalTabs: { [session.id]: [tab] },
        activeTerminalTab: { [session.id]: tabId },
        sessionPhaseRuns: { [session.id]: [agent] },
        selectedAgentId: { [session.id]: agent.id },
      });
    });

    it('waits for yes, then hands the tail of that tab to the named agent', async () => {
      const unregister = registerTerminalText({
        terminalId: tabId,
        reader: () => '2 tests failed',
      });
      const queueOutputHandoff = vi.fn();
      store.setState({ queueOutputHandoff });

      const step = await runStep({
        step: { commandId: 'terminalTab.sendLastOutput', args: { session: session.id } },
      });

      expect(step?.status).toBe('needs');
      expect(queueOutputHandoff).not.toHaveBeenCalled();

      await confirm();
      unregister();

      expect(queueOutputHandoff).toHaveBeenCalledWith(
        expect.objectContaining({ agentId: agent.id }),
      );
    });

    it('cancelled hands nothing over', async () => {
      const queueOutputHandoff = vi.fn();
      store.setState({ queueOutputHandoff });
      await runStep({
        step: { commandId: 'terminalTab.sendLastOutput', args: { session: session.id } },
      });

      await cancel();

      expect(queueOutputHandoff).not.toHaveBeenCalled();
    });
  });
});

type SaveParams = {
  readonly workspaceId: WorkspaceId;
  readonly key: string;
  readonly value: string | null;
};

describe('undo paths of the work board', () => {
  it('calendar.view writes the span of the named workspace and undoes back to the old span', async () => {
    const saveWorkspaceValue = vi.fn(async ({ workspaceId, key, value }: SaveParams) => {
      store.setState({ workspaceValues: { [workspaceId]: { [key]: value ?? '' } } });
    });
    store.setState({
      saveWorkspaceValue,
      workspaceValues: { [WORKSPACE]: { [CALENDAR_SPAN_KEY]: 'week' } },
    });

    const step = await runStep({ step: { commandId: 'calendar.view', args: { span: 'day' } } });

    expect(step?.outcome).toEqual({
      isOk: true,
      touched: [{ kind: 'workspace', id: WORKSPACE }],
      inverse: { args: { span: 'week', workspace: WORKSPACE } },
    });

    const entry = voiceTurnListOf({ state: store.getState() })[0];
    const isUndone = await store.getState().undoHistoryEntry({
      entryId: entry?.id ?? '',
      ports: voiceTestKit({ store, extra: commandMap }).ports,
    });

    expect(isUndone).toBe(true);
    expect(saveWorkspaceValue).toHaveBeenLastCalledWith({
      workspaceId: WORKSPACE,
      key: CALENDAR_SPAN_KEY,
      value: 'week',
    });
  });

  it('calendar.view fails in plain words, keeps the old span, and succeeds on retry', async () => {
    store.setState({
      saveWorkspaceValue: vi.fn(async () => {
        throw new Error('db down');
      }),
      workspaceValues: { [WORKSPACE]: { [CALENDAR_SPAN_KEY]: 'week' } },
    });
    const failed = await runStep({ step: { commandId: 'calendar.view', args: { span: 'day' } } });

    expect(failed?.status).toBe('failed');
    expect(store.getState().workspaceValues[WORKSPACE]?.[CALENDAR_SPAN_KEY]).toBe('week');

    const saveWorkspaceValue = vi.fn(async () => undefined);
    store.setState({ saveWorkspaceValue });
    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(saveWorkspaceValue).toHaveBeenCalledWith({
      workspaceId: WORKSPACE,
      key: CALENDAR_SPAN_KEY,
      value: 'day',
    });
  });

  it('notification.markUnread marks the named group and undoes by marking it read again', async () => {
    const markNotificationUnread = vi.fn(async (id: string): Promise<void> => {
      store.setState({
        notifications: store
          .getState()
          .notifications.map((notification) =>
            notification.id === id ? { ...notification, read: false } : notification,
          ),
      });
    });
    const markNotificationRead = vi.fn(async () => undefined);
    store.setState({ markNotificationUnread, markNotificationRead });

    await runStep({
      step: { commandId: 'notification.markUnread', args: { notification: pushFailed.id } },
    });

    expect(markNotificationUnread).toHaveBeenCalledWith(pushFailed.id);

    const entry = voiceTurnListOf({ state: store.getState() })[0];
    const isUndone = await store.getState().undoHistoryEntry({
      entryId: entry?.id ?? '',
      ports: voiceTestKit({ store, extra: commandMap }).ports,
    });

    expect(isUndone).toBe(true);
    expect(markNotificationRead).toHaveBeenCalledWith(pushFailed.id);
  });

  it('reminder.markDone marks the named reminder and the store undo reopens it', async () => {
    vi.mocked(goodboyDb.markReminderDone).mockResolvedValue(true);
    vi.mocked(goodboyDb.readReminderEntry).mockResolvedValue({ ...reminder, doneAt: 9_000 });
    vi.mocked(goodboyDb.reopenReminder).mockResolvedValue(true);

    const step = await runStep({
      step: { commandId: 'reminder.markDone', args: { reminder: reminder.id } },
    });

    expect(step?.status).toBe('done');
    expect(goodboyDb.markReminderDone).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: WORKSPACE, reminderId: reminder.id }),
    );

    const entry = voiceTurnListOf({ state: store.getState() })[0];
    const isUndone = await store.getState().undoHistoryEntry({
      entryId: entry?.id ?? '',
      ports: voiceTestKit({ store, extra: commandMap }).ports,
    });

    expect(isUndone).toBe(true);
    expect(goodboyDb.reopenReminder).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: WORKSPACE, reminderId: reminder.id }),
    );
  });

  it('task.unlink unlinks exactly the named task of the named session', async () => {
    const unlinkSessionExternalTask = vi.fn(async () => undefined);
    store.setState({ unlinkSessionExternalTask });

    const step = await runStep({ step: { commandId: 'task.unlink', args: { task: taskKey } } });

    expect(step?.status).toBe('done');
    expect(unlinkSessionExternalTask).toHaveBeenCalledWith(
      session.id,
      'linear',
      'ext-42',
      project.id,
    );
  });

  it('task.moveTo refuses a branch the task cannot move to and writes nothing', async () => {
    const moveSessionExternalTask = vi.fn(async () => undefined);
    store.setState({ moveSessionExternalTask });

    const step = await runStep({
      step: { commandId: 'task.moveTo', args: { task: taskKey, to: 'nowhere' } },
    });

    expect(step?.status).toBe('failed');
    expect(moveSessionExternalTask).not.toHaveBeenCalled();
  });
});
