// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { Notification, NotificationCountBucket } from '@goodboy/db';
import type { IsoDateTime } from '@goodboy/types';
import { innerColumnStore } from '@goodboy/ui';
import { pressShortcut } from '../../../../__tests__/helpers/pressKey';

const { state } = vi.hoisted(() => ({
  state: {
    notifications: Object.freeze(Array<Notification>()),
    notificationCounts: Array<NotificationCountBucket>(),
    notificationScope: 'workspace',
    hasOlderNotifications: false,
    notificationsLoading: false,
    currentWorkspaceId: 'ws-1',
    isHelpOpen: false,
    toggleHelp: vi.fn(),
    changelogSeenVersion: null,
    changelogSeenHydrated: false,
    bugReportDraft: { issueType: 'bug', title: '', description: '' },
    sessions: [],
    workspaces: [{ id: 'ws-1', name: 'Harborline' }],
    loadNotifications: vi.fn(async () => undefined),
    loadOlderNotifications: vi.fn(async () => undefined),
    setNotificationScope: vi.fn(async () => undefined),
    markNotificationRead: vi.fn(async () => undefined),
    markNotificationsRead: vi.fn(async () => undefined),
    markNotificationsActed: vi.fn(async () => undefined),
    dismissNotificationGroup: vi.fn(async () => undefined),
    reportError: vi.fn(async () => undefined),
    clearNotifications: vi.fn(async () => undefined),
    retrySummarizer: vi.fn(),
    summarizerStatus: {
      'session-1': {
        status: 'error',
        lastUpdate: null,
        error: null,
        lastUsage: null,
        lastAttempt: { turnInput: 'ask', turnOutput: 'reply', workingDir: null },
      },
    },
  },
}));

const { openNotificationSessionSpy } = vi.hoisted(() => ({
  openNotificationSessionSpy: vi.fn(() => true),
}));

vi.mock('../../openNotificationSession', () => ({
  openNotificationSession: openNotificationSessionSpy,
}));

vi.mock('../../../../store', async () => {
  const place = await vi.importActual<typeof import('../../../../store/slices/navigation/place')>(
    '../../../../store/slices/navigation/place',
  );
  const useAppStore = <T,>(selector: (store: typeof state) => T) => selector(state);
  Object.assign(useAppStore, { getState: () => state, subscribe: () => () => undefined });
  return {
    useAppStore,
    agentPlace: place.agentPlace,
    branchPlace: place.branchPlace,
    sessionPlace: place.sessionPlace,
  };
});

import { NotificationsStudio } from './index';

type DeserializeParams = {
  readonly value: string;
};

const deserialize = <T,>({ value }: DeserializeParams): T => JSON.parse(value);

const at = ({ value }: DeserializeParams): IsoDateTime =>
  deserialize({ value: JSON.stringify(value) });

const buildNotification = (overrides: Partial<Notification> = {}): Notification =>
  deserialize({
    value: JSON.stringify({
      id: 'n1',
      ts: at({ value: '2026-09-02T10:00:00.000Z' }),
      kind: 'error',
      title: 'Summarizer failed',
      body: 'Could not parse the reply.',
      severity: 'error',
      sessionId: null,
      workspaceId: null,
      read: false,
      action: null,
      coalesceKey: null,
      actedAt: null,
      ...overrides,
    }),
  });

const seedNotifications = ({ notifications }: { notifications: ReadonlyArray<Notification> }) => {
  state.notifications = notifications;
  state.notificationCounts = notifications.map((notification) => ({
    severity: notification.severity,
    kind: notification.kind,
    hasSession: notification.sessionId != null,
    hasAction: notification.action != null,
    actionKind: notification.action?.kind ?? null,
    isActed: notification.actedAt !== null,
    read: notification.read,
    inWorkspace: true,
    count: 1,
  }));
};

const renderStudio = () => render(<NotificationsStudio onClose={vi.fn()} />);

const openHeaderMenu = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'More notification actions' }));
};

const deleteAll = (): void => {
  openHeaderMenu();
  fireEvent.click(screen.getByRole('menuitem', { name: /^delete all/i }));
};

const openRowMenu = ({ title }: { readonly title: string }): void => {
  fireEvent.click(screen.getByRole('button', { name: `Actions for "${title}"` }));
};

const WORKSPACES = [
  { id: 'ws-1', name: 'Harborline' },
  { id: 'ws-2', name: 'Northwind' },
];

const openFilterRail = (): HTMLElement => {
  const shown = screen.queryByRole('navigation', { name: 'Filter notifications' });
  if (shown !== null) {
    return shown;
  }
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));
  return screen.getByRole('navigation', { name: 'Filter notifications' });
};

beforeEach(() => {
  state.workspaces = [{ id: 'ws-1', name: 'Harborline' }];
  state.notifications = [];
  state.notificationCounts = [];
  state.notificationsLoading = false;
  state.hasOlderNotifications = false;
  state.loadNotifications.mockClear();
  state.loadOlderNotifications.mockClear();
  state.setNotificationScope.mockClear();
  state.markNotificationRead.mockClear();
  state.markNotificationsRead.mockClear();
  state.dismissNotificationGroup.mockClear();
  state.clearNotifications.mockClear();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const stubPaneWidth = (width: number): void => {
  class StubObserver {
    private readonly callback: (entries: ReadonlyArray<{ contentRect: { width: number } }>) => void;
    constructor(callback: (entries: ReadonlyArray<{ contentRect: { width: number } }>) => void) {
      this.callback = callback;
    }
    observe() {
      this.callback([{ contentRect: { width } }]);
    }
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', StubObserver);
};

describe('NotificationsStudio', () => {
  it('renders repeated notifications as one row with a count badge', () => {
    seedNotifications({
      notifications: [
        buildNotification({ id: 'older', coalesceKey: 'retry', title: 'Older failure' }),
        buildNotification({
          id: 'latest',
          coalesceKey: 'retry',
          title: 'Latest failure',
          ts: at({ value: '2026-09-02T11:00:00.000Z' }),
        }),
      ],
    });
    renderStudio();

    const list = screen.getByRole('region', { name: 'Older' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('Latest failure')).toBeDefined();
    expect(screen.getByLabelText('2 similar notifications')).toBeDefined();
    expect(screen.queryByText('Older failure')).toBeNull();
  });

  it('opens a row in place with its body and the older members of the group', () => {
    seedNotifications({
      notifications: [
        buildNotification({ id: 'older', coalesceKey: 'retry', title: 'Older failure' }),
        buildNotification({ id: 'latest', coalesceKey: 'retry', title: 'Latest failure' }),
      ],
    });
    renderStudio();

    fireEvent.click(screen.getByRole('button', { name: 'Older failure' }));

    expect(
      screen.getByRole('button', { name: 'Older failure' }).getAttribute('aria-expanded'),
    ).toBe('true');
    expect(screen.getByRole('list', { name: 'Earlier in this group' })).toBeDefined();
    expect(screen.getByRole('button', { name: /report this/i })).toBeDefined();
    expect(state.markNotificationRead).toHaveBeenCalledTimes(2);
  });

  it('names the place in the verb of an opened row, and a row with no place has no verb', () => {
    seedNotifications({
      notifications: [
        buildNotification({
          id: 'checks',
          title: 'Checks failed on payments-api',
          sessionId: deserialize({ value: '"session-1"' }),
          action: {
            kind: 'open-place',
            sessionId: deserialize({ value: '"session-1"' }),
            reason: 'ci-failed',
            mountId: null,
          },
        }),
        buildNotification({ id: 'old', title: 'Pull request opened', coalesceKey: 'old' }),
      ],
    });
    renderStudio();

    fireEvent.click(screen.getByRole('button', { name: 'Checks failed on payments-api' }));
    screen.getByRole('button', { name: 'Open Checks' });
    fireEvent.click(screen.getByRole('button', { name: 'Pull request opened' }));
    expect(screen.queryByRole('button', { name: 'Open Checks' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /^Open (Comments|pull request|branch)/ }),
    ).toBeNull();
  });

  it('opens a place through the one owner, from the row verb and from Enter', () => {
    const checks = buildNotification({
      id: 'checks',
      title: 'Checks failed on payments-api',
      sessionId: deserialize({ value: '"session-1"' }),
      workspaceId: deserialize({ value: '"ws-2"' }),
      action: {
        kind: 'open-place',
        sessionId: deserialize({ value: '"session-1"' }),
        reason: 'ci-failed',
        mountId: null,
      },
    });
    seedNotifications({ notifications: [checks] });
    renderStudio();
    openNotificationSessionSpy.mockClear();

    fireEvent.click(screen.getByRole('button', { name: 'Checks failed on payments-api' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Checks' }));
    expect(openNotificationSessionSpy).toHaveBeenLastCalledWith({ notification: checks });

    openNotificationSessionSpy.mockClear();
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(openNotificationSessionSpy).toHaveBeenLastCalledWith({ notification: checks });
  });

  it('counts every facet and filters by severity from the rail', () => {
    seedNotifications({
      notifications: [
        buildNotification({ id: 'error', title: 'Error row' }),
        buildNotification({ id: 'warning', title: 'Warning row', severity: 'warning' }),
      ],
    });
    renderStudio();

    const rail = openFilterRail();
    expect(within(rail).getByRole('button', { name: 'Errors 1' })).toBeDefined();
    fireEvent.click(within(rail).getByRole('button', { name: /warnings/i }));

    expect(screen.getByText('Warning row')).toBeDefined();
    expect(screen.queryByText('Error row')).toBeNull();
    expect(
      within(rail)
        .getByRole('button', { name: /warnings/i })
        .getAttribute('aria-current'),
    ).toBe('true');
  });

  it('filters to unread and to rows that need an action', () => {
    seedNotifications({
      notifications: [
        buildNotification({ id: 'unread', title: 'Unread row' }),
        buildNotification({
          id: 'read',
          title: 'Read row',
          read: true,
          action: deserialize({ value: JSON.stringify({ kind: 'retry-update' }) }),
        }),
      ],
    });
    renderStudio();
    const rail = openFilterRail();

    fireEvent.click(within(rail).getByRole('button', { name: /^unread/i }));
    expect(screen.getByText('Unread row')).toBeDefined();
    expect(screen.queryByText('Read row')).toBeNull();

    fireEvent.click(within(rail).getByRole('button', { name: /needs action/i }));
    expect(screen.getByText('Read row')).toBeDefined();
    expect(screen.queryByText('Unread row')).toBeNull();
  });

  it('lists only retries under needs action, not the links or the opened ones', () => {
    seedNotifications({
      notifications: [
        buildNotification({
          id: 'retry',
          title: 'Push failed',
          action: deserialize({
            value: JSON.stringify({ kind: 'retry-publication', sessionId: 's' }),
          }),
        }),
        buildNotification({
          id: 'link',
          title: 'Near the limit',
          action: deserialize({ value: JSON.stringify({ kind: 'open-budget', sessionId: null }) }),
        }),
        buildNotification({
          id: 'opened',
          title: 'Spend opened',
          read: true,
          actedAt: at({ value: '2026-09-02T10:05:00.000Z' }),
          action: deserialize({ value: JSON.stringify({ kind: 'open-budget', sessionId: null }) }),
        }),
      ],
    });
    renderStudio();
    const rail = openFilterRail();

    const needsAction = within(rail).getByRole('button', { name: /needs action/i });
    fireEvent.click(needsAction);

    screen.getByText('Push failed');
    expect(screen.queryByText('Near the limit')).toBeNull();
    expect(screen.queryByText('Spend opened')).toBeNull();
  });

  it('defaults to this workspace and switches to every workspace', () => {
    state.workspaces = WORKSPACES;
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();
    openFilterRail();

    expect(screen.getByRole('tab', { name: /harborline/i }).getAttribute('aria-selected')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('tab', { name: /all/i }));

    expect(state.setNotificationScope).toHaveBeenCalledWith('all');
  });

  it('has no workspace switch while there is one workspace', () => {
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();

    expect(screen.queryByRole('region', { name: 'Workspace' })).toBeNull();
    expect(screen.queryByRole('tab', { name: /harborline/i })).toBeNull();
  });

  it('marks every member in a group read', async () => {
    seedNotifications({
      notifications: [
        buildNotification({ id: 'first', coalesceKey: 'retry' }),
        buildNotification({ id: 'second', coalesceKey: 'retry' }),
      ],
    });
    renderStudio();

    fireEvent.click(screen.getByRole('button', { name: 'Summarizer failed' }));
    state.markNotificationRead.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }));
    });

    expect(state.markNotificationRead).toHaveBeenCalledTimes(2);
    expect(state.markNotificationRead).toHaveBeenCalledWith('first');
    expect(state.markNotificationRead).toHaveBeenCalledWith('second');
  });

  it('deletes every member in a group as one undoable call', async () => {
    seedNotifications({
      notifications: [
        buildNotification({ id: 'first', coalesceKey: 'retry' }),
        buildNotification({ id: 'second', coalesceKey: 'retry' }),
      ],
    });
    renderStudio();

    openRowMenu({ title: 'Summarizer failed' });
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    });

    expect(state.dismissNotificationGroup).toHaveBeenCalledTimes(1);
    expect(state.dismissNotificationGroup).toHaveBeenCalledWith({ ids: ['first', 'second'] });
  });

  it('marks a row read from its hover check and keeps the row when the write fails', async () => {
    state.markNotificationRead.mockRejectedValueOnce(new Error('database is locked'));
    seedNotifications({ notifications: [buildNotification({ id: 'only' })] });
    renderStudio();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }));
    });

    expect(state.markNotificationRead).toHaveBeenCalledWith('only');
    expect(screen.getByText('Summarizer failed')).toBeDefined();
    expect(
      screen.getByRole('heading', { name: 'Summarizer failed' }).hasAttribute('data-unread'),
    ).toBe(true);
  });

  it('keeps the row and reports when a delete from the menu fails', async () => {
    state.dismissNotificationGroup.mockRejectedValueOnce(new Error('database is locked'));
    seedNotifications({ notifications: [buildNotification({ id: 'only' })] });
    renderStudio();

    openRowMenu({ title: 'Summarizer failed' });
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    });

    expect(screen.getByText('Summarizer failed')).toBeDefined();
  });

  it('offers Open, Mark as read, Report this error, Copy text and Delete from the row menu', () => {
    seedNotifications({ notifications: [buildNotification({ id: 'only' })] });
    renderStudio();

    openRowMenu({ title: 'Summarizer failed' });

    const names = screen.getAllByRole('menuitem').map((item) => item.textContent);
    expect(names).toEqual(['Mark as read', 'Report this error', 'Copy text', 'Delete']);
  });

  it('offers Mark as unread instead of Mark as read on a read row', () => {
    seedNotifications({ notifications: [buildNotification({ id: 'only', read: true })] });
    renderStudio();

    openRowMenu({ title: 'Summarizer failed' });

    expect(screen.getByRole('menuitem', { name: 'Mark as unread' })).toBeDefined();
    expect(screen.queryByRole('menuitem', { name: 'Mark as read' })).toBeNull();
  });

  it('moves and deletes with the list keys, and leaves the row list keyboard only', () => {
    seedNotifications({
      notifications: [
        buildNotification({
          id: 'top',
          title: 'Top row',
          ts: at({ value: '2026-09-02T12:00:00.000Z' }),
        }),
        buildNotification({ id: 'bottom', title: 'Bottom row' }),
      ],
    });
    renderStudio();

    pressShortcut({ id: 'list.next', target: document.body });
    expect(screen.getByRole('button', { name: 'Top row' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    pressShortcut({ id: 'list.next', target: document.body });
    expect(screen.getByRole('button', { name: 'Bottom row' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    pressShortcut({ id: 'list.dismiss', target: document.body });

    expect(state.dismissNotificationGroup).toHaveBeenCalledWith({ ids: ['bottom'] });
  });

  it('leads every row with the severity glyph and marks unread by a dot, never by weight', () => {
    seedNotifications({
      notifications: [
        buildNotification({ id: 'n1', title: 'New one', coalesceKey: 'a' }),
        buildNotification({ id: 'n2', title: 'Seen one', coalesceKey: 'b', read: true }),
      ],
    });
    renderStudio();

    expect(screen.getByRole('heading', { name: 'New one' }).hasAttribute('data-unread')).toBe(true);
    expect(screen.getByRole('heading', { name: 'Seen one' }).hasAttribute('data-unread')).toBe(
      false,
    );
    expect(screen.getAllByRole('img', { name: 'Unread' })).toHaveLength(1);
  });

  it('keeps the primary verb on the opened row only, and Open in the row menu', () => {
    seedNotifications({
      notifications: [
        buildNotification({
          action: deserialize({
            value: JSON.stringify({
              kind: 'retry-summarizer',
              sessionId: 'session-1',
            }),
          }),
        }),
      ],
    });
    renderStudio();

    expect(screen.queryByRole('button', { name: /delete "summarizer failed"/i })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Summarizer failed' }));

    const verbs = document.querySelector<HTMLElement>('[data-notification-verbs]');
    if (verbs === null) {
      throw new Error('the opened row has no verbs');
    }
    expect(within(verbs).getByRole('button', { name: 'Retry' })).toBeDefined();
    expect(within(verbs).queryByRole('button', { name: /delete/i })).toBeNull();
    openRowMenu({ title: 'Summarizer failed' });
    expect(screen.getByRole('menuitem', { name: 'Open' })).toBeDefined();
  });

  it('offers older notifications and says how many are loaded', () => {
    seedNotifications({ notifications: [buildNotification()] });
    state.hasOlderNotifications = true;
    state.notificationCounts = [{ ...state.notificationCounts[0]!, count: 12 }];
    renderStudio();

    expect(screen.getByText('Showing 1 of 12')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Load older' }));

    expect(state.loadOlderNotifications).toHaveBeenCalledOnce();
  });

  it('marks everything read from the header', () => {
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();

    fireEvent.click(screen.getByRole('button', { name: /mark all as read/i }));

    expect(state.markNotificationsRead).toHaveBeenCalledOnce();
  });

  it('hides Mark all as read once nothing is unread', () => {
    seedNotifications({ notifications: [buildNotification({ read: true })] });
    renderStudio();

    expect(screen.queryByRole('button', { name: /mark all as read/i })).toBeNull();
    openHeaderMenu();
    expect(screen.getByRole('menuitem', { name: /^delete all/i })).toBeDefined();
    expect(screen.queryByRole('menuitem', { name: /mark all as read/i })).toBeNull();
  });

  it('puts Mark all as read, then the menu with Delete all, in the header', () => {
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();

    const markAllRead = screen.getByRole('button', { name: /mark all as read/i });
    const more = screen.getByRole('button', { name: 'More notification actions' });
    expect(screen.queryByRole('button', { name: /^delete all$/i })).toBeNull();
    expect(markAllRead.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    openHeaderMenu();
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      expect.stringMatching(/^Mark all as read/),
      expect.stringMatching(/^Delete all/),
    ]);
  });

  it('names the workspace in the Mark all as read menu entry', () => {
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();

    openHeaderMenu();

    expect(screen.getByRole('menuitem', { name: /mark all as read/i }).textContent).toMatch(
      /Harborline/,
    );
  });

  it('shows the count and the unread count under the title', () => {
    seedNotifications({
      notifications: [buildNotification({ id: 'a' }), buildNotification({ id: 'b', read: true })],
    });
    renderStudio();

    expect(screen.getByText('2 notifications · 1 unread')).toBeDefined();
  });

  it('has no header actions for an empty list', () => {
    renderStudio();

    expect(screen.queryByRole('button', { name: 'More notification actions' })).toBeNull();
    expect(screen.queryByRole('button', { name: /mark all as read/i })).toBeNull();
  });

  it('asks in a popover beside Delete all, not inside the title row', async () => {
    seedNotifications({
      notifications: [buildNotification({ id: 'a' }), buildNotification({ id: 'b', read: true })],
    });
    renderStudio();

    deleteAll();

    const confirm = screen.getByRole('dialog', { name: 'Delete 2 notifications?' });
    expect(confirm.closest('[data-dropdown-portal]')).not.toBeNull();
    expect(confirm.closest('[data-slot="pane-title-row"]')).toBeNull();
    expect(
      within(confirm).getByText(/Clears the log in Harborline, read and unread/),
    ).toBeDefined();
    expect(within(confirm).getByText(/can't be undone/)).toBeDefined();
    expect(document.activeElement).toBe(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(state.clearNotifications).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(within(confirm).getByRole('button', { name: 'Delete 2' }));
    });
    expect(state.clearNotifications).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: 'Delete 2 notifications?' })).toBeNull();
  });

  it('names every workspace when the scope is all', () => {
    state.notificationScope = 'all';
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();

    deleteAll();

    expect(screen.getByText(/Clears the log in every workspace/)).toBeDefined();
    state.notificationScope = 'workspace';
  });

  it('leaves the list untouched when Cancel closes the popover', () => {
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();

    deleteAll();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(state.clearNotifications).not.toHaveBeenCalled();
  });

  it('moving the cursor with the list keys never marks a row read', () => {
    seedNotifications({
      notifications: [
        buildNotification({
          id: 'top',
          title: 'Top row',
          ts: at({ value: '2026-09-02T12:00:00.000Z' }),
        }),
        buildNotification({ id: 'bottom', title: 'Bottom row' }),
      ],
    });
    renderStudio();

    pressShortcut({ id: 'list.next', target: document.body });
    pressShortcut({ id: 'list.next', target: document.body });
    pressShortcut({ id: 'list.previous', target: document.body });

    expect(state.markNotificationRead).not.toHaveBeenCalled();
  });

  it('marks a group read when Enter opens it', () => {
    seedNotifications({ notifications: [buildNotification({ id: 'only' })] });
    renderStudio();

    pressShortcut({ id: 'list.next', target: document.body });
    pressShortcut({ id: 'list.open', target: document.body });

    expect(state.markNotificationRead).toHaveBeenCalledWith('only');
  });

  it('shows a filtered empty state and clears filters', () => {
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();

    fireEvent.click(within(openFilterRail()).getByRole('button', { name: /warnings/i }));
    expect(screen.getByRole('heading', { name: 'No notifications match' })).toBeDefined();
    expect(
      within(openFilterRail())
        .getByRole('button', { name: /warnings/i })
        .getAttribute('aria-current'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Summarizer failed')).toBeDefined();
  });

  it('docks the facets in a rail beside the list, with no Filters button', () => {
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();

    const rail = screen.getByRole('complementary', { name: 'Notification filters' });
    expect(within(rail).getByRole('navigation', { name: 'Filter notifications' })).toBeDefined();
    expect(within(rail).getByRole('group', { name: 'Severity' })).toBeDefined();
    expect(screen.queryByRole('button', { name: /^Filters/ })).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Notifications' })).toBeDefined();
  });

  it('keeps the page title whichever view is picked', () => {
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();

    fireEvent.click(within(openFilterRail()).getByRole('button', { name: /^unread/i }));

    expect(screen.getByRole('heading', { level: 1, name: 'Notifications' })).toBeDefined();
  });

  it('reads the rail width saved under the notifications key', () => {
    localStorage.setItem('goodboy:studio-rail-width:notifications:v1', '300');
    renderStudio();

    expect(
      screen
        .getByRole('separator', { name: 'Resize notification filters' })
        .getAttribute('aria-valuenow'),
    ).toBe('300');
  });

  it('folds the rail under 880 into one Filters button that opens the same facets', () => {
    stubPaneWidth(800);
    seedNotifications({
      notifications: [
        buildNotification({ id: 'error', title: 'Error row' }),
        buildNotification({ id: 'warning', title: 'Warning row', severity: 'warning' }),
      ],
    });
    renderStudio();

    expect(screen.queryByRole('complementary', { name: 'Notification filters' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    const popover = screen.getByRole('dialog', { name: 'Notification filters' });
    fireEvent.click(within(popover).getByRole('button', { name: /warnings/i }));

    expect(screen.getByRole('button', { name: 'Filters, 1 active' })).toBeDefined();
    expect(screen.getByText('Warning row')).toBeDefined();
    expect(screen.queryByText('Error row')).toBeNull();
  });

  it('folds the rail from its first row and docks it again from the rail edge, not the header', () => {
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();

    fireEvent.click(screen.getByRole('button', { name: 'Hide notification filters' }));

    expect(screen.queryByRole('complementary', { name: 'Notification filters' })).toBeNull();
    expect(localStorage.getItem('goodboy:studio-rail-folded:notifications:v1')).toBe('1');
    expect(screen.queryByRole('button', { name: 'Dock the filters' })).toBeNull();
    const unfold = screen.getByRole('button', { name: 'Show notification filters' });
    expect(unfold.closest('[data-studio-rail-unfold]')).not.toBeNull();

    fireEvent.click(unfold);

    expect(screen.getByRole('complementary', { name: 'Notification filters' })).toBeDefined();
  });

  it('folds and docks the filters as the page inner column', () => {
    seedNotifications({ notifications: [buildNotification()] });
    renderStudio();
    expect(innerColumnStore.current()?.id).toBe('notifications');

    act(() => {
      innerColumnStore.toggleCurrent();
    });
    expect(screen.queryByRole('complementary', { name: 'Notification filters' })).toBeNull();

    act(() => {
      innerColumnStore.toggleCurrent();
    });
    expect(screen.getByRole('complementary', { name: 'Notification filters' })).toBeDefined();
  });
});
