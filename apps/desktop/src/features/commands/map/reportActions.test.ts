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
import {
  brandId,
  type MeetingId,
  type MeetingReport,
  type MeetingReportId,
  type ReminderEntry,
  type Session,
} from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { CommitResult } from '../../../store/runtime/state-writes/commitAfterConfirm';
import type { PlanInputStep } from '../plan';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';

const workspace = aWorkspace({ name: 'Harborline' });
const MEETING_ID = brandId<MeetingId>({ value: 'meeting-rates' });
const ACTION_TEXT = 'Send the rates note to Northwind';
const KEY = `${MEETING_ID}|${ACTION_TEXT}`;

const REPORT: MeetingReport = {
  id: brandId<MeetingReportId>({ value: 'report-rates' }),
  meetingId: MEETING_ID,
  provider: 'local',
  model: 'local',
  wordsSent: 120,
  summary: 'Rates review with Northwind.',
  decisionsJson: '[]',
  actionsJson: JSON.stringify([{ text: ACTION_TEXT, owner: 'Robin Hale' }]),
  ask: '',
  sectionsJson: '[]',
  createdAt: 0,
  updatedAt: 0,
};

const TODO_OK: CommitResult<ReminderEntry> = {
  isOk: true,
  value: {
    id: brandId({ value: 'todo-1' }),
    workspaceId: workspace.id,
    kind: 'todo',
    text: ACTION_TEXT,
    body: '',
    trigger: 'none',
    dueAt: null,
    offsetMs: null,
    target: null,
    meetingId: MEETING_ID,
    repoPath: null,
    snoozedUntil: null,
    doneAt: null,
    repeatRule: null,
    createdAt: 0,
  },
};

const SESSION_OK: CommitResult<Session> = { isOk: true, value: aSession({ goal: ACTION_TEXT }) };

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    meetingPage: {
      status: 'ready',
      meetingId: MEETING_ID,
      detail: {
        state: {
          meeting: {
            id: MEETING_ID,
            sourceId: null,
            eventUid: 'rates-review',
            occurrenceDate: 0,
            titleSnapshot: 'Rates review',
            startAt: 0,
            endAt: 0,
            createdAt: 0,
            updatedAt: 0,
          },
          noteCount: 0,
          transcriptMinutes: null,
          hasReport: true,
          isTranscribing: false,
          marks: [],
        },
        notes: [],
        lines: [],
        speakers: [],
        captures: [],
        report: REPORT,
      },
    },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const livePlanId = (): string => store.getState().voicePlan?.id ?? '';

type IdParams = {
  readonly id: string;
};

const byId = ({ id }: IdParams): AnyVoiceCommand => {
  const found = commandMap.find((command) => command.id === id);
  if (found === undefined) {
    throw new Error(`missing ${id}`);
  }
  return found;
};

const todoStep: PlanInputStep = { commandId: 'reportAction.addTodo', args: { action: KEY } };
const sessionStep: PlanInputStep = {
  commandId: 'reportAction.startSession',
  args: { action: KEY },
};

describe('the meeting action commands', () => {
  it('creating a session confirms, adding a todo does not', () => {
    expect(riskOf({ command: byId({ id: 'reportAction.startSession' }) })).toBe('confirm');
    expect(riskOf({ command: byId({ id: 'reportAction.addTodo' }) })).not.toBe('confirm');
  });
});

describe('reportAction.addTodo', () => {
  it('adds the named action of the open report to the todos of the workspace', async () => {
    const addMeetingActionTodo = vi.fn(async () => TODO_OK);
    store.setState({ addMeetingActionTodo });

    const step = await runStep({ step: todoStep });

    expect(step?.status).toBe('done');
    expect(addMeetingActionTodo).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: workspace.id,
        meetingId: MEETING_ID,
        text: ACTION_TEXT,
      }),
    );
  });

  it('fails the step when the todo is not saved, and adds it on the retry', async () => {
    store.setState({
      addMeetingActionTodo: vi.fn(async () => ({ isOk: false as const, error: 'disk full' })),
    });

    const step = await runStep({ step: todoStep });

    expect(step?.status).toBe('failed');

    const addMeetingActionTodo = vi.fn(async () => TODO_OK);
    store.setState({ addMeetingActionTodo });
    await store.getState().retryStep({ planId: livePlanId(), stepIndex: 0 });

    expect(addMeetingActionTodo).toHaveBeenCalledTimes(1);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('says the action is gone when another meeting is open', async () => {
    const addMeetingActionTodo = vi.fn(async () => TODO_OK);
    store.setState({ addMeetingActionTodo, meetingPage: null });

    const step = await runStep({ step: todoStep });

    expect(step?.status).not.toBe('done');
    expect(addMeetingActionTodo).not.toHaveBeenCalled();
  });
});

describe('reportAction.startSession', () => {
  it('shows the line that goes to the session, creates nothing before the yes', async () => {
    const startMeetingActionSession = vi.fn(async () => SESSION_OK);
    store.setState({ startMeetingActionSession });

    const step = await runStep({ step: sessionStep });

    expect(step?.pending?.kind).toBe('confirm');
    expect(startMeetingActionSession).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });

    expect(startMeetingActionSession).toHaveBeenCalledWith({
      workspaceId: workspace.id,
      meetingId: MEETING_ID,
      line: ACTION_TEXT,
    });
  });

  it('a cancel creates nothing', async () => {
    const startMeetingActionSession = vi.fn(async () => SESSION_OK);
    store.setState({ startMeetingActionSession });
    await runStep({ step: sessionStep });

    await store.getState().cancelPlan({ planId: livePlanId() });

    expect(startMeetingActionSession).not.toHaveBeenCalled();
  });
});
