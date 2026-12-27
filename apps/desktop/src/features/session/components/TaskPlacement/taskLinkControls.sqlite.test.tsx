import { LinkIssueAction } from '../SessionOverviewPane/LinkIssueAction';
import type { SessionEventId } from '@goodboy/types';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from '@testing-library/react';
import { ToastProvider } from '../../../../shared/components/Toast';
import { UndoToastBridge } from '../../../../app/components/UndoToastBridge';
import { LinkedTaskRow } from '../LinkedWork/LinkedTaskRow';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { PutOnBranchPopover } from './PutOnBranchPopover';
import { TASK_KIND } from '../../../actions/kinds/task';
import type { ActionEnv } from '../../../actions/types';
import { useTimelineOpen } from '../../hooks/useTimelineOpen';
import type { TimelineTopLevelEntry } from '../../timeline/buildTimelineGroups';
import { listSessionEvents } from '@goodboy/db';
import { storySqlite } from '../../../../store/storyHarness';
import type { MountId, ProjectId } from '@goodboy/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import type { IsoDateTime, SessionExternalTask, SessionId, WorkspaceId } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';

beforeAll(async () => {
  await import('../SessionOverviewPane/LinkWorkPanel');
});

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const WORKSPACE_ID = 'workspace-harborline' as WorkspaceId;
const SESSION_ID = 'session-ledger-export' as SessionId;

const TASK: SessionExternalTask = {
  sessionId: SESSION_ID,
  provider: 'linear',
  externalId: 'lin-412',
  identifier: 'HBL-412',
  url: 'https://linear.app/harborline/issue/HBL-412',
  title: 'Duplicate credit on webhook redelivery',
  createdAt: '2026-10-02T09:00:00.000Z' as IsoDateTime,
  scope: 'branch',
  branch: 'hl/ledger-export',
  relation: 'closes',
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline' }),
  });
  await insertSession(db, aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID }));
  useAppStore.setState({ sessionExternalTasks: {} });
});

const storedLinks = () =>
  rowsOf<{ scope: string; branch: string | null }>({
    sql: 'SELECT scope, branch FROM session_external_tasks ORDER BY scope, branch',
  });

const seed = async () => {
  await useAppStore.getState().linkSessionExternalTask(SESSION_ID, { ...TASK, scope: 'session' });
  await useAppStore.getState().linkSessionExternalTask(SESSION_ID, TASK);
  await useAppStore
    .getState()
    .linkSessionExternalTask(SESSION_ID, { ...TASK, branch: 'hl/notify-retry' });
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type RenderRowParams = {
  readonly task?: SessionExternalTask;
  readonly branches?: ReadonlyArray<string>;
};

const renderRow = ({
  task = { ...TASK, scope: 'session', branch: undefined },
  branches = [TASK.branch ?? '', 'hl/notify-retry'],
}: RenderRowParams = {}) => {
  render(
    <ToastProvider>
      <UndoToastBridge />
      <ObjectMenuProvider>
        <LinkedTaskRow
          sessionId={SESSION_ID}
          task={task}
          branches={branches}
          record={null}
          isUnlinking={false}
          onOpened={() => undefined}
          onUnlink={() => undefined}
          onPress={() => undefined}
        />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
};

const openRowMenu = () => {
  fireEvent.contextMenu(screen.getByRole('button', { name: /^Open HBL-412/ }), {
    clientX: 20,
    clientY: 20,
  });
  return screen.getByRole('menu', { name: 'Task actions' });
};

const unlinkEvent = async (): Promise<TimelineTopLevelEntry> => {
  const event = (await listSessionEvents({ db: storySqlite(), sessionId: SESSION_ID })).find(
    (row) => row.kind === 'issue_unlinked',
  );
  if (event === undefined) {
    throw new Error('Expected unlink event');
  }
  return { kind: 'event', id: event.id, at: event.createdAt, event };
};

describe('task link controls', () => {
  it('opens Link a task prefilled for a legacy unlink event', async () => {
    vi.useFakeTimers();
    stubStoryInvoke({ gh_run: () => 'harborline/payments-api' });
    const session = aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID });
    useAppStore.setState({ sessions: [session] });
    render(
      <ToastProvider>
        <LinkIssueAction session={session} />
      </ToastProvider>,
    );
    const { result } = renderHook(() => useTimelineOpen({ sessionId: SESSION_ID }));
    const entry: TimelineTopLevelEntry = {
      kind: 'event',
      id: 'legacy-unlink',
      at: TASK.createdAt,
      event: {
        id: 'legacy-unlink' as SessionEventId,
        sessionId: SESSION_ID,
        kind: 'issue_unlinked',
        createdAt: TASK.createdAt,
        payload: { identifier: TASK.identifier, url: TASK.url },
      },
    };
    act(() => {
      result.current({ entry })?.open();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe(TASK.url);
  });

  it('opens the task directly and has no overflow trigger', async () => {
    await seed();
    renderRow();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Open HBL-412/ }));
    });
    expect(useAppStore.getState().activeLens[SESSION_ID]).toBe('linear');
    expect(useAppStore.getState().focusedExternalTask[SESSION_ID]?.externalId).toBe(
      TASK.externalId,
    );
    expect(screen.queryByRole('button', { name: 'Actions for HBL-412' })).toBeNull();
  });

  it('names its branches and keeps Unlink on the row', async () => {
    await seed();
    renderRow();

    const open = screen.getByRole('button', { name: /^Open HBL-412/ });
    expect(open.getAttribute('aria-label')).toBe('Open HBL-412 on 2 branches');
    expect(open.textContent).toContain('HBL-412');
    expect(open.textContent).toContain(TASK.title);
    expect(
      screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Open HBL-412 on 2 branches', 'Unlink HBL-412']);
  });

  it('unlinks from the row menu without a confirmation or a toast and restores with the keyboard undo', async () => {
    await seed();
    renderRow();
    const menu = openRowMenu();
    await act(async () => {
      fireEvent.click(within(menu).getByRole('menuitem', { name: 'Unlink' }));
    });
    expect(await storedLinks()).toEqual([]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Unlinked HBL-412')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });
    expect(await storedLinks()).toHaveLength(3);
  });

  it('moves a sole branch placement to the session from Move to without a toast', async () => {
    await useAppStore.getState().linkSessionExternalTask(SESSION_ID, TASK);
    renderRow({ task: TASK, branches: [TASK.branch ?? ''] });
    const menu = openRowMenu();
    fireEvent.click(within(menu).getByRole('menuitem', { name: /^Move to/ }));
    const choices = screen.getByRole('menu', { name: 'Move to' });
    await act(async () => {
      fireEvent.click(within(choices).getByRole('menuitemradio', { name: /This session/ }));
    });
    expect(await storedLinks()).toEqual([{ scope: 'session', branch: TASK.branch }]);
    expect(screen.queryByText('HBL-412 is on the session again')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });
    expect(await storedLinks()).toEqual([{ scope: 'branch', branch: TASK.branch }]);
  });

  it('takes the task off one branch when it has another placement', async () => {
    const project = aProject({ workspaceId: WORKSPACE_ID, name: 'payments-api' });
    const projectId = project.id;
    useAppStore.setState({ projects: [project] });
    await useAppStore.getState().linkSessionExternalTask(SESSION_ID, { ...TASK, projectId });
    await useAppStore
      .getState()
      .linkSessionExternalTask(SESSION_ID, { ...TASK, projectId, branch: 'hl/notify-retry' });
    renderRow({ task: { ...TASK, projectId }, branches: [TASK.branch ?? ''] });
    const menu = openRowMenu();
    await act(async () => {
      fireEvent.click(within(menu).getByRole('menuitem', { name: 'Remove from this branch' }));
    });
    expect(await storedLinks()).toEqual([{ scope: 'branch', branch: 'hl/notify-retry' }]);
    expect(screen.queryByText(`HBL-412 is off payments-api / ${TASK.branch}`)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });
    expect(await storedLinks()).toHaveLength(2);
  });

  it('shows branch placement as a visible action and moves a session task onto that branch', async () => {
    const projectId = 'project-payments-api' as ProjectId;
    await useAppStore
      .getState()
      .linkSessionExternalTask(SESSION_ID, { ...TASK, scope: 'session', projectId });
    render(
      <PutOnBranchPopover
        sessionId={SESSION_ID}
        projectId={projectId}
        mountId={'mount-payments' as MountId}
        branch="hl/refund"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Link a task to hl/refund' }));
    const picker = screen.getByRole('dialog', { name: 'Link a task to this branch' });
    within(picker).getByRole('button', { name: 'New branch for HBL-412' });
    await act(async () => {
      fireEvent.click(within(picker).getByRole('menuitem', { name: /^HBL-412/ }));
    });
    expect(await storedLinks()).toEqual([{ scope: 'branch', branch: 'hl/refund' }]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps placement on another branch when adding the task to this one', async () => {
    const projectId = 'project-payments-api' as ProjectId;
    await useAppStore.getState().linkSessionExternalTask(SESSION_ID, { ...TASK, projectId });
    render(
      <PutOnBranchPopover
        sessionId={SESSION_ID}
        projectId={projectId}
        mountId={'mount-payments' as MountId}
        branch="hl/refund"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Link a task to hl/refund' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: /^HBL-412/ }));
    });
    expect(await storedLinks()).toHaveLength(2);
  });

  it('offers the placement only when a linked task is not already on that branch', async () => {
    const projectId = 'project-payments-api' as ProjectId;
    const props = {
      sessionId: SESSION_ID,
      projectId,
      mountId: 'mount-payments' as MountId,
      branch: TASK.branch ?? '',
    };
    const { container } = render(<PutOnBranchPopover {...props} />);
    expect(screen.queryByRole('button', { name: /^Link a task to/ })).toBeNull();
    await act(async () => {
      await useAppStore.getState().linkSessionExternalTask(SESSION_ID, { ...TASK, projectId });
    });
    expect(screen.queryByRole('button', { name: /^Link a task to/ })).toBeNull();
    await act(async () => {
      await useAppStore.getState().linkSessionExternalTask(SESSION_ID, {
        ...TASK,
        externalId: 'lin-413',
        identifier: 'HBL-413',
        branch: 'hl/notify-retry',
        projectId,
      });
    });
    screen.getByRole('button', { name: `Link a task to ${props.branch}` });
    expect(container.textContent).not.toContain('Link a task to');
  });

  it('opens the worktree form from the branch row action', async () => {
    const projectId = 'project-payments-api' as ProjectId;
    await useAppStore
      .getState()
      .linkSessionExternalTask(SESSION_ID, { ...TASK, scope: 'session', projectId });
    render(
      <PutOnBranchPopover
        sessionId={SESSION_ID}
        projectId={projectId}
        mountId={'mount-payments' as MountId}
        branch="hl/refund"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Link a task to hl/refund' }));
    fireEvent.click(screen.getByRole('button', { name: 'New branch for HBL-412' }));
    screen.getByRole('textbox', { name: 'Branch name' });
    screen.getByRole('button', { name: 'Create branch' });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    screen.getByRole('menuitem', { name: /^HBL-412/ });
  });

  it('re-links all placements from a persisted Activity event after the Undo stack is gone', async () => {
    await seed();
    await useAppStore
      .getState()
      .unlinkSessionExternalTask(SESSION_ID, TASK.provider, TASK.externalId);
    const entry = await unlinkEvent();
    useAppStore.setState({ undoStack: [] });
    const { result } = renderHook(() => useTimelineOpen({ sessionId: SESSION_ID }));
    const target = result.current({ entry });
    expect(target?.label).toBe('Re-link');
    await act(async () => {
      target?.open();
    });
    expect(await storedLinks()).toHaveLength(3);
  });

  it('refuses persisted Activity Re-link when the task has a new placement', async () => {
    await seed();
    await useAppStore
      .getState()
      .unlinkSessionExternalTask(SESSION_ID, TASK.provider, TASK.externalId);
    const entry = await unlinkEvent();
    useAppStore.setState({ undoStack: [] });
    await useAppStore.getState().linkSessionExternalTask(SESSION_ID, { ...TASK, branch: 'hl/new' });
    const { result } = renderHook(() => useTimelineOpen({ sessionId: SESSION_ID }));
    await act(async () => {
      result.current({ entry })?.open();
    });
    expect(await storedLinks()).toEqual([{ scope: 'branch', branch: 'hl/new' }]);
  });

  it('registry unlink removes only one project and registers a single Undo', async () => {
    const payments = 'project-payments-api' as ProjectId;
    const ledger = 'project-ledger-core' as ProjectId;
    await useAppStore
      .getState()
      .linkSessionExternalTask(SESSION_ID, { ...TASK, projectId: payments });
    await useAppStore
      .getState()
      .linkSessionExternalTask(SESSION_ID, { ...TASK, projectId: ledger });
    const facts = TASK_KIND.facts({
      state: useAppStore.getState(),
      target: {
        kind: 'task',
        sessionId: SESSION_ID,
        provider: TASK.provider,
        externalId: TASK.externalId,
        projectId: payments,
        branch: null,
      },
    });
    if (facts === null) {
      throw new Error('Expected task facts');
    }
    const env: ActionEnv = {
      getState: useAppStore.getState,
      showToast: () => undefined,
      copyText: async () => undefined,
      origin: 'menu',
      anchorKey: null,
      viewing: null,
    };
    await TASK_KIND.actions
      .find((action) => action.id === 'task.unlink')
      ?.run({ facts, env, choice: null });
    expect(
      useAppStore.getState().sessionExternalTasks[SESSION_ID]?.map((row) => row.projectId),
    ).toEqual([ledger]);
    expect(useAppStore.getState().undoStack).toHaveLength(1);
    await useAppStore.getState().undoLastOperation({});
    expect(await storedLinks()).toHaveLength(2);
  });
});
