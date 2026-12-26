// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { insertWorkspace, listReminderEntries } from '@goodboy/db';
import {
  brandId,
  REMINDER_KINDS,
  type CalendarEvent,
  type CalendarSourceId,
  type IsoDateTime,
  type PullRequestState,
  type ReminderEntry,
  type ReminderTarget,
  type ReminderTrigger,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, anAgent, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { runObjectAction } from '../../actions/registry';
import { bindTarget } from '../../actions/registry';
import type { ActionEnv, ObjectTarget } from '../../actions/types';
import { useReminderTriggers } from './hooks/useReminderTriggers';
import { useDueReminders } from './ReminderNeedsYouCards/useDueReminders';
import { pullRequestReminderIdOf } from './pullRequestReminderIdOf';
import { ReminderNeedsYouCards } from './ReminderNeedsYouCards';
import { snoozeTimesOf } from './snoozeTimesOf';

const HOUR_MS = 3_600_000;
const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });
const PR_NUMBER = 412;

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const prOf = ({ checks }: { readonly checks: PullRequestState['checks'] }): PullRequestState => ({
  number: PR_NUMBER,
  title: 'Settle the duplicate credit',
  url: 'https://github.com/harborline/payments-api/pull/412',
  state: 'open',
  mergeable: true,
  checks,
  baseBranch: 'main',
  headBranch: 'hl/fix-duplicate-credit',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-11-27T10:00:00.000Z',
});

const setChecks = ({ checks }: { readonly checks: PullRequestState['checks'] }): void => {
  useAppStore.setState({
    sessionGithub: {
      [SESSION]: {
        pr: prOf({ checks }),
        linkedIssues: [],
        fetchedAt: null,
        failedAt: null,
        loading: false,
        error: null,
        detail: null,
        detailFetchedAt: null,
        detailLoading: false,
        detailError: null,
      },
    },
  });
};

const CALL: CalendarEvent = {
  id: 'src-northwind:standup:1000',
  sourceId: brandId<CalendarSourceId>({ value: 'src-northwind' }),
  calendarId: 'team',
  uid: 'standup@northwind',
  title: 'ledger-core standup',
  start: 0,
  end: 0,
  isAllDay: false,
  location: '',
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
};

const setCallEnd = ({ end }: { readonly end: number }): void => {
  useAppStore.setState({
    calendarDay: {
      range: { from: 0, to: end + HOUR_MS },
      events: [{ ...CALL, start: end - HOUR_MS, end }],
      cancelled: [],
      hiddenCount: 0,
      failedSources: [],
    },
  });
};

type AddParams = {
  readonly text: string;
  readonly trigger: ReminderTrigger;
  readonly dueAt?: number | null;
  readonly target?: ReminderTarget | null;
};

const add = async ({ text, trigger, dueAt = null, target = null }: AddParams) => {
  const added = await useAppStore.getState().addCaptureEntry({
    workspaceId,
    kind: 'reminder',
    text,
    trigger,
    dueAt,
    target,
    meeting: null,
    repoPath: null,
    isUndoable: false,
  });
  if (!added.isOk) {
    throw new Error('reminder not added');
  }
  return added.value;
};

const PR_TARGET: ReminderTarget = {
  kind: 'pull_request',
  id: pullRequestReminderIdOf({ sessionId: SESSION, mountId: null, prNumber: PR_NUMBER }),
};

const stored = async (): Promise<ReadonlyArray<ReminderEntry>> =>
  listReminderEntries({ db: storySqlite(), workspaceId, kinds: REMINDER_KINDS, doneSince: 0 });

const countFires = () => {
  const db = storySqlite();
  const original = db.execute.bind(db);
  const fires: Array<string> = [];
  vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
    if (sql.includes('due_at IS NULL')) {
      fires.push(sql);
    }
    return original(sql, params);
  });
  return fires;
};

const dueTexts = () => {
  const { result } = renderHook(() => useDueReminders({}));
  return result.current.map((reminder) => reminder.text);
};

const envOf = (): ActionEnv => ({
  getState: useAppStore.getState,
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'menu',
  anchorKey: null,
  viewing: null,
});

const reminderTarget = ({ reminder }: { readonly reminder: ReminderEntry }): ObjectTarget => ({
  kind: 'reminder',
  workspaceId,
  reminderId: reminder.id,
});

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({
    currentWorkspaceId: workspaceId,
    sessions: [aSession({ id: SESSION, workspaceId, goal: 'Settle the duplicate credit' })],
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('reminders that land in needs you', () => {
  it('shows a timed reminder only once its time has come', async () => {
    await add({ text: 'Ping Teo about notify-relay', trigger: 'time', dueAt: Date.now() - 1000 });
    await add({ text: 'Review payments-api', trigger: 'time', dueAt: Date.now() + HOUR_MS });

    expect(dueTexts()).toEqual(['Ping Teo about notify-relay']);
  });

  it('fires a CI green reminder once, and it stays when the checks turn red again', async () => {
    setChecks({ checks: 'pending' });
    await add({ text: 'CI is green on #412', trigger: 'ci_green', target: PR_TARGET });
    const fires = countFires();
    renderHook(() => useReminderTriggers({}));
    expect(dueTexts()).toEqual([]);

    act(() => setChecks({ checks: 'success' }));
    await vi.waitFor(() => expect(dueTexts()).toEqual(['CI is green on #412']));
    act(() => setChecks({ checks: 'failure' }));
    act(() => setChecks({ checks: 'success' }));

    expect(dueTexts()).toEqual(['CI is green on #412']);
    expect(fires).toHaveLength(1);
    expect((await stored())[0]?.dueAt).not.toBeNull();
  });

  it('fires an agent done reminder once, after the agent that was running finished', async () => {
    await add({
      text: 'Read the ledger-core plan',
      trigger: 'agent_done',
      target: { kind: 'session', id: SESSION },
    });
    const fires = countFires();
    const agent = anAgent({ sessionId: SESSION, kind: 'implementer', status: 'running' });
    useAppStore.setState({ sessionPhaseRuns: { [SESSION]: [agent] } });
    renderHook(() => useReminderTriggers({}));
    expect(dueTexts()).toEqual([]);

    const finishedAt = brandId<IsoDateTime>({ value: new Date(Date.now() + 1000).toISOString() });
    act(() =>
      useAppStore.setState({
        sessionPhaseRuns: {
          [SESSION]: [{ ...agent, status: 'completed', lastFinishedAt: finishedAt }],
        },
      }),
    );
    await vi.waitFor(() => expect(dueTexts()).toEqual(['Read the ledger-core plan']));
    act(() => useAppStore.setState({ sessionPhaseRuns: { [SESSION]: [{ ...agent }] } }));

    expect(fires).toHaveLength(1);
  });

  it('fires a call end reminder once the call has ended', async () => {
    setCallEnd({ end: Date.now() + HOUR_MS });
    await add({
      text: 'Send the Northwind notes',
      trigger: 'call_end',
      target: { kind: 'event', id: CALL.id },
    });
    const fires = countFires();
    renderHook(() => useReminderTriggers({}));
    expect(dueTexts()).toEqual([]);

    act(() => setCallEnd({ end: Date.now() - HOUR_MS }));

    await vi.waitFor(() => expect(dueTexts()).toEqual(['Send the Northwind notes']));
    expect(fires).toHaveLength(1);
  });

  it('keeps a fact reminder waiting when the write fails', async () => {
    setChecks({ checks: 'success' });
    await add({ text: 'CI is green on #412', trigger: 'ci_green', target: PR_TARGET });
    const db = storySqlite();
    const original = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
      if (sql.includes('due_at IS NULL')) {
        throw new Error('disk unavailable');
      }
      return original(sql, params);
    });

    renderHook(() => useReminderTriggers({}));

    await vi.waitFor(() =>
      expect(
        useAppStore
          .getState()
          .notifications.filter((notification) => notification.kind === 'error')
          .map((notification) => notification.title),
      ).toContain("Couldn't bring the reminder to Needs you"),
    );
    expect(dueTexts()).toEqual([]);
    expect((await stored())[0]?.dueAt).toBeNull();
  });

  it('tries a failed fact reminder again after leaving the workspace and coming back', async () => {
    setChecks({ checks: 'success' });
    await add({ text: 'CI is green on #412', trigger: 'ci_green', target: PR_TARGET });
    const db = storySqlite();
    const original = db.execute.bind(db);
    let isDiskGone = true;
    vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
      if (isDiskGone && sql.includes('due_at IS NULL')) {
        throw new Error('disk unavailable');
      }
      return original(sql, params);
    });
    renderHook(() => useReminderTriggers({}));
    await vi.waitFor(() =>
      expect(
        useAppStore.getState().notifications.map((notification) => notification.title),
      ).toContain("Couldn't bring the reminder to Needs you"),
    );

    isDiskGone = false;
    act(() => useAppStore.setState({ currentWorkspaceId: null }));
    act(() => useAppStore.setState({ currentWorkspaceId: workspaceId }));

    await vi.waitFor(() => expect(dueTexts()).toEqual(['CI is green on #412']));
  });

  it('fires a call end reminder after a restart, with no calendar page open', async () => {
    const end = Date.now() - HOUR_MS;
    stubStoryInvoke({
      calendar_list_events: () => ({
        items: [{ ...CALL, start: end - HOUR_MS, end }],
        failedSources: [],
      }),
    });
    await useAppStore.getState().addCalendarSource({
      source: {
        id: CALL.sourceId,
        kind: 'ics',
        label: 'Northwind team',
        host: 'calendar.northwind.example',
        createdAt: 10,
      },
    });
    await add({
      text: 'Send the Northwind notes',
      trigger: 'call_end',
      target: { kind: 'event', id: CALL.id },
    });

    renderHook(() => useReminderTriggers({}));

    await vi.waitFor(() => expect(dueTexts()).toEqual(['Send the Northwind notes']));
    expect(useAppStore.getState().calendarDay).toBeNull();
  });

  it('keeps an undone reminder open when an older read answers late', async () => {
    const reminder = await add({
      text: 'Ping Teo about notify-relay',
      trigger: 'time',
      dueAt: Date.now() - 1000,
    });
    await useAppStore.getState().markCaptureDone({ workspaceId, entryId: reminder.id });
    const db = storySqlite();
    const original = db.select.bind(db);
    let answer: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let hasRead = false;
    vi.spyOn(db, 'select').mockImplementationOnce(async (sql, params) => {
      const rows = await original(sql, params);
      hasRead = true;
      await held;
      return rows;
    });
    const late = useAppStore.getState().loadCaptureEntries({ workspaceId, doneSince: 0 });
    await vi.waitFor(() => expect(hasRead).toBe(true));

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    answer();
    await late;

    expect(dueTexts()).toEqual(['Ping Teo about notify-relay']);
  });

  it('snoozes a due reminder for an hour from its row menu', async () => {
    const reminder = await add({
      text: 'Ping Teo about notify-relay',
      trigger: 'time',
      dueAt: Date.now() - 1000,
    });

    await runObjectAction({
      target: reminderTarget({ reminder }),
      actionId: 'reminder.snoozeHour',
      env: envOf(),
    });

    expect(dueTexts()).toEqual([]);
    const snoozed = (await stored())[0]?.snoozedUntil ?? 0;
    expect(snoozed).toBeGreaterThan(Date.now() + HOUR_MS - 60_000);
  });

  it('snoozes a due reminder until the next morning of work at nine', async () => {
    const reminder = await add({
      text: 'Ping Teo about notify-relay',
      trigger: 'time',
      dueAt: Date.now() - 1000,
    });

    await runObjectAction({
      target: reminderTarget({ reminder }),
      actionId: 'reminder.snoozeTomorrow',
      env: envOf(),
    });

    expect(dueTexts()).toEqual([]);
    expect((await stored())[0]?.snoozedUntil).toBe(snoozeTimesOf({ now: Date.now() }).nextMorning);
  });

  it('marks a due reminder done from its row and brings it back with undo', async () => {
    const reminder = await add({
      text: 'Ping Teo about notify-relay',
      trigger: 'time',
      dueAt: Date.now() - 1000,
    });

    await runObjectAction({
      target: reminderTarget({ reminder }),
      actionId: 'reminder.markDone',
      env: envOf(),
    });
    expect(dueTexts()).toEqual([]);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    expect(dueTexts()).toEqual(['Ping Teo about notify-relay']);
  });

  it('opens the pull request a reminder names', async () => {
    setChecks({ checks: 'success' });
    const reminder = await add({
      text: 'CI is green on #412',
      trigger: 'ci_green',
      dueAt: Date.now() - 1000,
      target: PR_TARGET,
    });
    const navigate = vi.spyOn(useAppStore.getState(), 'navigate');

    render(<ReminderNeedsYouCards reminders={[reminder]} />);
    screen.getByText('Settle the duplicate credit');
    screen.getByRole('button', { name: 'Open CI is green on #412, reminder' }).click();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
    expect(navigate.mock.calls[0]?.[0].to).toMatchObject({
      at: 'session',
      sessionId: SESSION,
      view: { lens: 'branch', target: { kind: 'branch', mountId: null, tab: 'pr' } },
    });
  });

  it('falls back to plain text and opens the note under the pen when the target is gone', async () => {
    const reminder = await add({
      text: 'Read the ledger-core plan',
      trigger: 'agent_done',
      dueAt: Date.now() - 1000,
      target: { kind: 'session', id: 'session-gone' },
    });

    render(<ReminderNeedsYouCards reminders={[reminder]} />);
    expect(document.querySelector('[data-slot="card-context"]')).toBeNull();
    screen.getByRole('button', { name: 'Open Read the ledger-core plan, reminder' }).click();

    await vi.waitFor(() =>
      expect(useAppStore.getState().notesPanel).toEqual({ isOpen: true, entryId: reminder.id }),
    );
  });

  it('adds a CI green reminder from the pull request menu once', async () => {
    setChecks({ checks: 'pending' });
    const target: ObjectTarget = { kind: 'pullRequest', sessionId: SESSION, prNumber: PR_NUMBER };
    const entryIds = () =>
      bindTarget({ state: useAppStore.getState(), target })
        ?.resolve()
        .map((action) => action.id) ?? [];
    expect(entryIds()).toContain('pullRequest.remindWhenGreen');

    await runObjectAction({ target, actionId: 'pullRequest.remindWhenGreen', env: envOf() });

    expect(
      (await stored()).map((reminder) => [reminder.text, reminder.trigger, reminder.target]),
    ).toEqual([['CI is green on #412', 'ci_green', PR_TARGET]]);
    expect(entryIds()).not.toContain('pullRequest.remindWhenGreen');
  });
});

describe('reminders of every workspace', () => {
  it('brings a reminder of workspace B to Needs you while only workspace A has a window', async () => {
    const other = nextWorkspaceId();
    await insertWorkspace({
      db: storySqlite(),
      workspace: buildStoryWorkspace({ id: other, name: 'Northwind', slug: 'northwind' }),
    });
    await useAppStore.getState().addCaptureEntry({
      workspaceId: other,
      kind: 'reminder',
      text: 'Send the Northwind notes',
      trigger: 'time',
      dueAt: Date.now() - 1000,
      target: null,
      meeting: null,
      repoPath: null,
      isUndoable: false,
    });
    useAppStore.setState({
      captureEntries: [],
      workspaces: [
        buildStoryWorkspace({ id: workspaceId }),
        buildStoryWorkspace({ id: other, name: 'Northwind', slug: 'northwind' }),
      ],
    });

    renderHook(() => useReminderTriggers({}));

    await vi.waitFor(() => expect(dueTexts()).toEqual(['Send the Northwind notes']));
  });

  it('still lists a due reminder when the system refuses banners', async () => {
    await add({ text: 'Ping Teo about notify-relay', trigger: 'time', dueAt: Date.now() - 1000 });

    expect(dueTexts()).toEqual(['Ping Teo about notify-relay']);
  });
});
