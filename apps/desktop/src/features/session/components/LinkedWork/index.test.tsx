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

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import type { Session, SessionExternalTask } from '@goodboy/types';
import { aSession, nextSessionId, nextWorkspaceId, TEST_NOW } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { ToastProvider } from '../../../../shared/components/Toast';
import { linkIssueEventName } from '../../../actions/kinds/session';
import { openLens } from '../../openLens';
import { SessionDropPill } from '../SessionOverviewPane/SessionDropPill';
import { TaskDragLayer } from '../SessionOverviewPane/TaskDragLayer';
import { LinkedWork } from '.';

const WORKSPACE_ID = nextWorkspaceId();
const SESSION_ID = nextSessionId();
const SESSION = aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID });

type TaskParams = Partial<SessionExternalTask> & Pick<SessionExternalTask, 'identifier' | 'title'>;

const taskOf = ({ identifier, title, ...rest }: TaskParams): SessionExternalTask => ({
  sessionId: SESSION_ID,
  provider: 'linear',
  externalId: identifier.toLowerCase(),
  identifier,
  title,
  url: `https://linear.app/harborline/issue/${identifier}`,
  createdAt: TEST_NOW,
  scope: 'session',
  relation: 'part-of',
  ...rest,
});

const CREDIT = taskOf({ identifier: 'HBL-412', title: 'Retried webhooks post a second credit' });
const ROUNDING = taskOf({ identifier: 'HBL-405', title: 'Payout limits', relation: 'closes' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
  await import('../SessionOverviewPane/LinkWorkPanel');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline' }),
  });
  await insertSession(db, SESSION);
  stubStoryInvoke({ gh_run: () => 'harborline/payments-api' });
  useAppStore.setState({
    sessions: [SESSION],
    currentWorkspaceId: WORKSPACE_ID,
    currentSessionId: SESSION_ID,
    sessionExternalTasks: { [SESSION_ID]: [] },
  });
});

afterEach(cleanup);

type LinkParams = {
  readonly tasks: ReadonlyArray<SessionExternalTask>;
};

const link = async ({ tasks }: LinkParams): Promise<void> => {
  for (const task of tasks) {
    await useAppStore.getState().linkSessionExternalTask(SESSION_ID, task);
  }
  useAppStore.setState({ undoStack: [] });
};

type ShowParams = {
  readonly session?: Session;
};

const show = ({ session = SESSION }: ShowParams = {}): void => {
  useAppStore.getState().navigate({ to: sessionPlace({ sessionId: SESSION_ID }) });
  render(
    <ToastProvider>
      <TaskDragLayer />
      <SessionDropPill />
      <LinkedWork session={session} />
    </ToastProvider>,
  );
};

const press = async (name: string | RegExp): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

const list = async (): Promise<HTMLElement> =>
  screen.findByRole('dialog', { name: 'Linked tasks' });

const storedTasks = () =>
  rowsOf<{ identifier: string }>({
    sql: 'SELECT identifier FROM session_external_tasks ORDER BY identifier',
  });

describe('the linked tasks of a session', () => {
  it('offers Link a task in words with none, and links one from there', async () => {
    show();
    await press('Link a task');

    const search = within(await list()).getByRole('combobox', { name: 'Search work to link' });
    fireEvent.change(search, { target: { value: CREDIT.url } });
    await act(async () => {
      fireEvent.click(await screen.findByRole('option', { name: 'Link HBL-412' }));
    });

    await waitFor(async () => expect(await storedTasks()).toEqual([{ identifier: 'HBL-412' }]));
    expect(screen.queryByRole('dialog', { name: 'Linked tasks' })).toBeNull();
    screen.getByRole('button', { name: /^Open HBL-412,/ });
  });

  it('always offers a small plus beside one task, and no count', async () => {
    await link({ tasks: [CREDIT] });
    show();

    expect(screen.queryByRole('button', { name: /^Show all/ })).toBeNull();
    await press('Link a task');

    within(await list()).getByRole('button', { name: 'Open HBL-412' });
  });

  it('opens the same list from +N and from the plus', async () => {
    await link({ tasks: [CREDIT, ROUNDING] });
    show();
    const namesOf = async () =>
      within(await within(await list()).findByRole('list', { name: 'Linked tasks' }))
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label'));

    await press('Show all 2 linked tasks');
    const fromCount = await namesOf();
    await press('Show all 2 linked tasks');
    await press('Link a task');

    expect(fromCount).toEqual(['Open HBL-412', 'Unlink HBL-412', 'Open HBL-405', 'Unlink HBL-405']);
    expect(await namesOf()).toEqual(fromCount);
  });

  it('unlinks on the row at once and takes it back with Undo, in the same place', async () => {
    await link({ tasks: [CREDIT, ROUNDING] });
    show();
    await press('Show all 2 linked tasks');
    await list();

    await press('Unlink HBL-412');

    const undo = screen.getByRole('button', { name: 'Undo unlink of HBL-412' });
    expect(document.activeElement).toBe(undo);
    expect(await storedTasks()).toEqual([{ identifier: 'HBL-405' }]);

    await act(async () => {
      fireEvent.click(undo);
    });

    await screen.findByRole('button', { name: 'Unlink HBL-412' });
    expect(await storedTasks()).toEqual([{ identifier: 'HBL-405' }, { identifier: 'HBL-412' }]);
    expect(screen.queryByRole('button', { name: /^Undo unlink/ })).toBeNull();
  });

  it('keeps the Undo of the last task in the open list', async () => {
    await link({ tasks: [CREDIT] });
    show();
    await press('Link a task');
    await list();

    await press('Unlink HBL-412');

    screen.getByRole('button', { name: 'Undo unlink of HBL-412' });
    expect(await storedTasks()).toEqual([]);
  });

  it('keeps the task and says why when the unlink fails', async () => {
    await link({ tasks: [CREDIT] });
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({
      reportError,
      unlinkSessionExternalTask: async () => {
        throw new Error('database is locked');
      },
    });
    show();
    await press('Link a task');
    await list();

    await press('Unlink HBL-412');

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't unlink HBL-412", sessionId: SESSION_ID }),
    );
    screen.getByRole('button', { name: 'Unlink HBL-412' });
  });

  it('links nothing on Enter before a row is chosen or something is typed', async () => {
    await link({ tasks: [CREDIT] });
    const linkSessionExternalTask = vi.fn(async () => undefined);
    useAppStore.setState({ linkSessionExternalTask });
    show();
    await press('Link a task');

    const search = within(await list()).getByRole('combobox');
    fireEvent.keyDown(search, { key: 'Enter' });

    expect(search.getAttribute('aria-activedescendant')).toBeNull();
    expect(linkSessionExternalTask).not.toHaveBeenCalled();
  });

  it('gives the focus back to the control that opened the list on Escape', async () => {
    await link({ tasks: [CREDIT, ROUNDING] });
    show();

    for (const name of ['Show all 2 linked tasks', 'Link a task']) {
      await press(name);
      const search = within(await list()).getByRole('combobox');
      search.focus();
      fireEvent.keyDown(search, { key: 'Escape' });
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Linked tasks' })).toBeNull(),
      );
      expect(document.activeElement).toBe(screen.getByRole('button', { name }));
    }
  });

  it('closes when a task is opened from the list', async () => {
    await link({ tasks: [CREDIT, ROUNDING] });
    show();
    await press('Show all 2 linked tasks');
    await list();

    await press('Open HBL-405');

    expect(useAppStore.getState().focusedExternalTask[SESSION_ID]?.externalId).toBe('hbl-405');
  });

  it('opens from a provider shortcut on the Overview, on that provider', async () => {
    show();
    act(() => openLens({ sessionId: SESSION_ID, lens: 'linear' }));

    await list();
    expect(useAppStore.getState().activeLens[SESSION_ID] ?? null).toBeNull();
  });

  it('counts an issue the pull request closes once, and opens it from the line', async () => {
    const issueUrl = 'https://github.com/harborline/payments-api/issues/57';
    useAppStore.setState({
      sessionGithub: {
        [SESSION_ID]: {
          pr: null,
          linkedIssues: [{ number: 57, title: 'Second credit', url: issueUrl, closes: true }],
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
    show();
    screen.getByRole('button', { name: 'Open issue #57, Second credit' });

    await act(async () => {
      await link({
        tasks: [
          taskOf({ provider: 'github', identifier: '#57', title: 'Second credit', url: issueUrl }),
        ],
      });
    });

    screen.getByRole('button', { name: 'Open #57, Second credit' });
    expect(screen.queryByRole('button', { name: /^Show all/ })).toBeNull();
  });

  it('leaves the list out of the way of a drag', async () => {
    await link({ tasks: [CREDIT, ROUNDING] });
    show();
    await press('Show all 2 linked tasks');
    await list();

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Open HBL-405' }), {
      button: 0,
      clientX: 10,
      clientY: 10,
    });
    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 60, clientY: 60 }));
    });

    expect(screen.queryByRole('dialog', { name: 'Linked tasks' })).toBeNull();
    screen.getByTestId('task-drag-ghost');
    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 90, clientY: 90 }));
    });
    expect(screen.getByTestId('task-drag-ghost').textContent).toContain('HBL-405');
    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup', { clientX: 90, clientY: 90 }));
    });
  });

  it('shows the tasks of an archived session and offers no new link', async () => {
    await link({ tasks: [CREDIT, ROUNDING] });
    show({ session: { ...SESSION, archivedAt: TEST_NOW } });

    expect(screen.queryByRole('button', { name: 'Link a task' })).toBeNull();
    act(() => {
      window.dispatchEvent(new CustomEvent(linkIssueEventName({ sessionId: SESSION_ID })));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    await press('Show all 2 linked tasks');

    const dialog = await list();
    within(dialog).getByRole('button', { name: 'Open HBL-412' });
    expect(within(dialog).queryByRole('combobox')).toBeNull();
  });
});
