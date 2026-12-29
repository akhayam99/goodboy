import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pressKey, pressShortcut } from '../../../../__tests__/helpers/pressKey';
import type { ShortcutId } from '../../../../shared/keyboard/registry';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { InboxProvider, InboxRecord } from '../../types';
import { closeLabelOf } from '../../../../shared/components/StudioShell/closeLabelOf';

const LINKED_SESSION_ID = 'session-7' as SessionId;

const ALL_PROVIDERS: ReadonlyArray<InboxProvider> = [
  'github',
  'gitlab',
  'bitbucket',
  'linear',
  'jira',
  'sentry',
];

const h = vi.hoisted(() => ({
  records: [] as InboxRecord[],
  isLoading: false,
  connected: [] as ReadonlyArray<string>,
  errors: {
    github: null as string | null,
    gitlab: null as string | null,
    linear: null as string | null,
    jira: null as string | null,
    sentry: null as string | null,
    bitbucket: null as string | null,
  },
  refetch: vi.fn(),
  openLink: vi.fn(),
  navigate: vi.fn(),
  isEscapeEnabled: true as boolean,
  closeLabel: '' as string,
  toggleStar: vi.fn<(record: InboxRecord) => Promise<void>>(async () => undefined),
  orderCalls: 0,
  newKeys: new Set<string>(),
  stars: null as unknown,
  projects: new Array<never>(),
  found: new Array<InboxRecord>(),
}));

vi.mock('../../../../shared/components/StudioShell', () => ({
  StudioShell: ({
    children,
    isEscapeEnabled,
    title,
    closeLabel,
  }: {
    children: (requestClose: () => void) => ReactNode;
    isEscapeEnabled: boolean;
    title: string;
    closeLabel?: string;
  }) => {
    h.isEscapeEnabled = isEscapeEnabled;
    h.closeLabel = closeLabelOf({ title, closeLabel });
    return <div>{children(vi.fn())}</div>;
  },
}));

vi.mock('../../../open/openLink', () => ({ openLink: h.openLink }));

vi.mock('../../../../store', () => ({
  useSessionById: (id: SessionId | null) =>
    id === LINKED_SESSION_ID ? { id, goal: '**Fix** the crash' } : null,
  useAppStore: Object.assign(
    <T,>(
      selector: (state: {
        readonly workspaces: ReadonlyArray<never>;
        readonly sessions: ReadonlyArray<never>;
        readonly sessionExternalTasks: Readonly<Record<string, never>>;
        readonly workspaceIntegrations: Readonly<Record<string, never>>;
        readonly navigate: () => void;
        readonly bugReportDraft: {
          readonly issueType: string;
          readonly title: string;
          readonly description: string;
        };
        readonly inboxRecordIndex: Readonly<Record<string, never>>;
        readonly taskFinds: Readonly<
          Record<string, { readonly records: ReadonlyArray<InboxRecord> }>
        >;
      }) => T,
    ) =>
      selector({
        workspaces: [],
        sessions: [],
        sessionExternalTasks: {},
        workspaceIntegrations: {},
        navigate: h.navigate,
        bugReportDraft: { issueType: 'bug', title: '', description: '' },
        inboxRecordIndex: {},
        taskFinds: { 'workspace-1': { records: h.found } },
      }),
    { getState: () => ({ navigate: h.navigate }) },
  ),
}));

vi.mock('../../useInboxStars', () => {
  h.stars = {
    rows: [],
    isStarred: () => false,
    canStar: () => true,
    toggle: h.toggleStar,
  };
  return { useInboxStars: () => h.stars };
});

vi.mock('../../hooks/useTaskVisit', () => ({
  useTaskVisit: () => ({ newKeys: h.newKeys }),
}));

vi.mock('../../orderInboxRecords', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../orderInboxRecords')>();
  return {
    orderInboxRecords: (params: Parameters<typeof actual.orderInboxRecords>[0]) => {
      h.orderCalls += 1;
      return actual.orderInboxRecords(params);
    },
  };
});

vi.mock('../../../integrations/hooks/useWorkspaceIssueLookup', () => ({
  useWorkspaceIssueLookup: () => ({
    code: null,
    state: { status: 'idle' },
    retry: () => undefined,
  }),
}));

vi.mock('../../useInboxRecords', () => ({
  useInboxRecords: () => ({
    records: h.records,
    isLoading: h.isLoading,
    loading: {
      github: false,
      gitlab: false,
      linear: false,
      jira: false,
      sentry: false,
      bitbucket: false,
    },
    errors: h.errors,
    connected: h.connected,
    projects: h.projects,
    refetch: h.refetch,
  }),
}));

vi.mock('./InboxDetail', () => ({
  InboxDetail: ({
    record,
    onDeselect,
    onOpenFull,
    launchFocusRequest,
  }: {
    record: InboxRecord;
    onDeselect: (() => void) | null;
    onOpenFull: (() => void) | null;
    launchFocusRequest: number;
  }) => (
    <div data-testid="detail" data-launch-request={launchFocusRequest}>
      {record.identifier}
      <button type="button" data-testid="detail-deselect" onClick={onDeselect ?? undefined} />
      <button type="button" data-testid="detail-open-full" onClick={onOpenFull ?? undefined} />
      <textarea aria-label="Comment" />
    </div>
  ),
}));

const { InboxStudio } = await import('.');

const record = (overrides: Partial<InboxRecord> & Pick<InboxRecord, 'key'>): InboxRecord => ({
  provider: 'github',
  kind: 'issue',
  identifier: '#0',
  title: 'untitled',
  state: 'open',
  updatedAt: '2026-08-01T10:00:00Z',
  url: '',
  stateLabel: 'Open',
  context: '',
  payload: {
    provider: 'github',
    kind: 'issue',
    issue: {
      number: 0,
      title: 'untitled',
      body: '',
      url: '',
      state: 'OPEN',
      labels: [],
      updatedAt: '',
    },
    sessionId: null,
  },
  ...overrides,
});

const githubIssue = record({
  key: 'github:issue:1',
  provider: 'github',
  kind: 'issue',
  identifier: '#1',
  title: 'Fix the flaky test',
  updatedAt: '2026-08-01T10:00:00Z',
});

const reviewRequest = record({
  key: 'bitbucket:pr:7',
  provider: 'bitbucket',
  kind: 'pr',
  identifier: '#7',
  title: 'ping the team',
  state: 'active',
  updatedAt: '2026-08-02T10:00:00Z',
});

const linearIssue = record({
  key: 'linear:issue:1',
  provider: 'linear',
  kind: 'issue',
  identifier: 'ENG-1',
  title: 'Ship the inbox',
  state: 'active',
  updatedAt: '2026-08-03T10:00:00Z',
  payload: {
    provider: 'linear',
    kind: 'issue',
    issue: {
      id: '1',
      identifier: 'ENG-1',
      title: 'Ship the inbox',
      description: null,
      url: '',
      state: { name: 'In Progress', type: 'started' },
      team: { key: 'ENG' },
      assignee: { name: 'Acme Ops' },
      updatedAt: '',
    },
    sessionId: null,
  },
});

const sentryError = record({
  key: 'sentry:error:1',
  provider: 'sentry',
  kind: 'error',
  identifier: 'GBY-1',
  title: 'TypeError boom',
  state: 'alert',
  updatedAt: '2026-08-04T10:00:00Z',
  payload: {
    provider: 'sentry',
    kind: 'error',
    issue: {
      id: '1',
      shortId: 'GBY-1',
      title: 'TypeError boom',
      culprit: null,
      level: null,
      status: 'unresolved',
      count: null,
      userCount: null,
      firstSeen: null,
      lastSeen: null,
      permalink: null,
      metadata: null,
    },
    sessionId: null,
  },
});

const linkedSentryError = record({
  key: 'sentry:error:2',
  provider: 'sentry',
  kind: 'error',
  identifier: 'GBY-2',
  title: 'RangeError boom',
  state: 'alert',
  updatedAt: '2026-08-05T10:00:00Z',
  payload: {
    provider: 'sentry',
    kind: 'error',
    issue: {
      id: '2',
      shortId: 'GBY-2',
      title: 'RangeError boom',
      culprit: null,
      level: null,
      status: 'unresolved',
      count: null,
      userCount: null,
      firstSeen: null,
      lastSeen: null,
      permalink: null,
      metadata: null,
    },
    sessionId: LINKED_SESSION_ID,
  },
});

const workspaceId = 'workspace-1' as WorkspaceId;

const renderStudio = (overrides: Partial<Parameters<typeof InboxStudio>[0]> = {}) =>
  render(
    <InboxStudio workspaceId={workspaceId} rootPath="/repo" onClose={vi.fn()} {...overrides} />,
  );

const detailText = (): string => screen.queryByTestId('detail')?.textContent ?? 'none';

const cursorKeys = (): ReadonlyArray<string> =>
  Array.from(document.querySelectorAll('[data-row-key][data-cursor]')).map(
    (row) => row.getAttribute('data-row-key') ?? '',
  );

const rowOrder = (): ReadonlyArray<string> =>
  within(screen.getByRole('list', { name: 'Task items' }))
    .getAllByRole('option')
    .map((option) => option.getAttribute('aria-label') ?? '');

const openFilters = (): void => {
  if (screen.queryByRole('navigation', { name: 'Filter tasks' }) !== null) {
    return;
  }
  fireEvent.click(screen.getByRole('button', { name: /^Filters(,|$)/ }));
};

const facet = (section: string, name: RegExp) => {
  openFilters();
  return within(
    within(screen.getByRole('navigation', { name: 'Filter tasks' })).getByRole('group', {
      name: section,
    }),
  ).getByRole('button', { name });
};

const press = (id: ShortcutId, target?: Element) =>
  pressShortcut({ id, target: target ?? document.body });

const openRow = (name: RegExp): HTMLElement => screen.getByRole('option', { name });

const VIEW_KEY = 'goodboy:task-list-view:v1:workspace-1';

const saveView = (view: { readonly scope: 'for-me' | 'all'; readonly groupBy: string }): void => {
  localStorage.setItem(VIEW_KEY, JSON.stringify(view));
};

beforeEach(() => {
  localStorage.clear();
  saveView({ scope: 'all', groupBy: 'none' });
  h.records = [sentryError, linearIssue, reviewRequest, githubIssue];
  h.isLoading = false;
  h.connected = ALL_PROVIDERS;
  h.errors = {
    github: null,
    gitlab: null,
    linear: null,
    jira: null,
    sentry: null,
    bitbucket: null,
  };
  h.refetch.mockReset();
  h.openLink.mockClear();
  h.toggleStar.mockClear();
  h.orderCalls = 0;
  h.newKeys = new Set();
  h.found = [];
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('InboxStudio', () => {
  it('names its close control after the Tasks page', () => {
    renderStudio();
    expect(h.closeLabel).toBe('Close tasks');
  });

  it('orders rows by time only, newest first, never by state', () => {
    h.records = [
      sentryError,
      linearIssue,
      reviewRequest,
      { ...githubIssue, updatedAt: '2026-08-09T10:00:00Z' },
    ];

    renderStudio();

    expect(rowOrder().map((text) => text.split(' ')[0])).toEqual(['#1', 'GBY-1', 'ENG-1', '#7']);
  });

  it('filters rows by the search query', () => {
    renderStudio();

    fireEvent.change(screen.getByLabelText('Search tasks'), {
      target: { value: 'flaky' },
    });

    screen.getByText('Fix the flaky test');
    expect(screen.queryByText('Ship the inbox')).toBeNull();
  });

  it('filters on the type facet and counts each type', () => {
    renderStudio();

    const errors = facet('Type', /Errors/);
    expect(errors.textContent).toContain('1');
    fireEvent.click(errors);

    expect(screen.getByText('TypeError boom')).toBeDefined();
    expect(screen.queryByText('Fix the flaky test')).toBeNull();
  });

  it('hides the types no connected tool can produce', () => {
    h.connected = ['github'];

    renderStudio();
    openFilters();

    expect(screen.queryByRole('group', { name: 'Type' })).not.toBeNull();
    expect(() => facet('Type', /Errors/)).toThrow();
  });

  it('filters rows on one source at a time', () => {
    renderStudio();

    fireEvent.click(facet('Source', /GitHub/));

    screen.getByText('Fix the flaky test');
    expect(screen.queryByText('Ship the inbox')).toBeNull();

    fireEvent.click(facet('Source', /Linear/));

    expect(screen.getByText('Ship the inbox')).toBeDefined();
    expect(screen.queryByText('Fix the flaky test')).toBeNull();
  });

  it('opens with a quiet cursor on the first row and no drawer', () => {
    renderStudio();

    expect(detailText()).toBe('none');
    const first = openRow(/TypeError boom/);
    expect(first.getAttribute('aria-selected')).toBe('false');
    expect(first?.getAttribute('data-cursor')).toBe('true');
    expect(openRow(/Ship the inbox/)?.hasAttribute('data-cursor')).toBe(false);
    expect(document.querySelectorAll('[data-row-key][data-selected="true"]')).toHaveLength(0);
  });

  it('opens the drawer on a click, with the row selected', () => {
    renderStudio();

    fireEvent.click(openRow(/Ship the inbox/));

    expect(openRow(/Ship the inbox/).getAttribute('aria-selected')).toBe('true');
    expect(openRow(/TypeError boom/).getAttribute('aria-selected')).toBe('false');
  });

  it('opens the detail of another row on a click', () => {
    renderStudio();

    fireEvent.click(openRow(/Ship the inbox/));

    expect(detailText()).toBe('ENG-1');
  });

  it('opens on the requested record, not the first row', () => {
    renderStudio({ initialRecordKey: 'github:issue:1' });

    expect(detailText()).toBe('#1');
  });

  it('opens a record Fido found at its host, which no list holds', () => {
    h.records = [linearIssue];
    h.found = [githubIssue];

    renderStudio({ initialRecordKey: 'github:issue:1' });

    expect(detailText()).toBe('#1');
    expect(screen.queryByRole('option', { name: /#1\b/ })).toBeNull();
  });

  it('opens the newer version when the host gave one after the list was read', () => {
    h.records = [githubIssue];
    h.found = [{ ...githubIssue, identifier: '#1 now', updatedAt: '2027-01-01T10:00:00Z' }];

    renderStudio({ initialRecordKey: 'github:issue:1' });

    expect(detailText()).toBe('#1 now');
  });

  it('puts the cursor on the first row once the records arrive, with no drawer', () => {
    h.records = [];
    const view = renderStudio();
    expect(cursorKeys()).toEqual([]);

    h.records = [sentryError, linearIssue];
    view.rerender(<InboxStudio workspaceId={workspaceId} rootPath="/repo" onClose={vi.fn()} />);

    expect(cursorKeys()).toEqual([sentryError.key]);
    expect(detailText()).toBe('none');
  });

  it('closes the detail from its close control and keeps the list and the cursor', () => {
    renderStudio();
    fireEvent.click(openRow(/Ship the inbox/));
    expect(detailText()).toBe('ENG-1');

    fireEvent.click(screen.getByTestId('detail-deselect'));

    expect(detailText()).toBe('none');
    expect(screen.getByText('Ship the inbox')).toBeDefined();
    expect(cursorKeys()).toEqual([linearIssue.key]);
  });

  it('keeps the detail closed after a close, until Enter or a click opens a row', () => {
    renderStudio();
    fireEvent.click(openRow(/Ship the inbox/));
    fireEvent.click(screen.getByTestId('detail-deselect'));
    expect(detailText()).toBe('none');

    press('list.next');
    expect(detailText()).toBe('none');
    expect(cursorKeys()).toEqual([reviewRequest.key]);

    press('list.open');
    expect(detailText()).toBe('#7');
  });

  it('moves the cursor with the next and previous keys and opens nothing', () => {
    renderStudio();

    press('list.next');
    press('list.next');
    press('list.next');
    expect(detailText()).toBe('none');
    expect(cursorKeys()).toEqual([githubIssue.key]);

    press('list.previous');
    expect(detailText()).toBe('none');
    expect(cursorKeys()).toEqual([reviewRequest.key]);
  });

  it('makes the drawer follow the cursor once one is open', () => {
    renderStudio();

    fireEvent.click(openRow(/TypeError boom/));
    expect(detailText()).toBe('GBY-1');

    press('list.next');
    expect(detailText()).toBe('ENG-1');

    press('list.next');
    expect(detailText()).toBe('#7');

    press('list.previous');
    expect(detailText()).toBe('ENG-1');
  });

  it('opens the cursor row in the pane on Enter, and starts from it on a second Enter', () => {
    renderStudio();
    expect(screen.queryByTestId('detail')).toBeNull();

    press('list.open');

    expect(detailText()).toBe('GBY-1');
    expect(screen.getByTestId('detail').getAttribute('data-launch-request')).toBe('0');
    expect(openRow(/TypeError boom/).getAttribute('aria-selected')).toBe('true');

    press('list.open');

    expect(screen.getByTestId('detail').getAttribute('data-launch-request')).toBe('1');
  });

  it('opens the row the cursor moved to on Enter', () => {
    renderStudio();

    press('list.next');
    press('list.open');

    expect(detailText()).toBe('ENG-1');
  });

  it('opens the first row in its tool on o', () => {
    h.records = [{ ...linearIssue, url: 'https://example.invalid/linear/ENG-1' }];
    renderStudio();

    press('list.openInTool');

    expect(h.openLink).toHaveBeenCalledWith({ url: 'https://example.invalid/linear/ENG-1' });
    expect(screen.queryByTestId('detail')).toBeNull();
  });

  it('focuses the search on slash', () => {
    renderStudio();

    press('list.search');
    expect(document.activeElement).toBe(screen.getByLabelText('Search tasks'));
  });

  it('acts from a focused row, where the click left the focus', () => {
    renderStudio();
    const row = openRow(/Ship the inbox/);
    fireEvent.click(row);
    row.focus();
    expect(document.activeElement).toBe(row);

    press('list.next', row);
    expect(detailText()).toBe('#7');

    press('list.open', openRow(/ping the team/));
    expect(screen.getByTestId('detail').getAttribute('data-launch-request')).toBe('1');
    expect(detailText()).toBe('#7');
  });

  it('leaves the keys to the search field while typing in it', () => {
    renderStudio();
    const search = screen.getByLabelText('Search tasks');
    search.focus();

    const next = press('list.next', search);
    pressKey({ code: 'KeyO', target: search });

    expect(next.defaultPrevented).toBe(false);
    expect(h.openLink).not.toHaveBeenCalled();
    expect(cursorKeys()).toEqual([sentryError.key]);
  });

  it('leaves the search field on Escape and gives the keys back to the list', () => {
    renderStudio();
    const search = screen.getByLabelText('Search tasks');
    search.focus();

    pressKey({ code: 'Escape', target: search });
    expect(document.activeElement).not.toBe(search);

    press('list.next');
    expect(cursorKeys()).toEqual([linearIssue.key]);
  });

  it('keeps the order of the rows while the keys move the cursor', () => {
    renderStudio();
    const ordered = h.orderCalls;
    expect(ordered).toBeGreaterThan(0);

    press('list.next');
    press('list.next');
    press('list.previous');
    press('list.reply');
    press('list.star');
    press('list.openInTool');

    expect(cursorKeys()).toEqual([linearIssue.key]);
    expect(h.orderCalls).toBe(ordered);
  });

  it('stars the selected row on s from the page body', () => {
    renderStudio();

    press('list.star');

    expect(h.toggleStar).toHaveBeenCalledTimes(1);
    expect(h.toggleStar.mock.calls[0]?.[0]).toMatchObject({ identifier: 'GBY-1' });
  });

  it('keeps rows free of buttons: no star or open control appears on a row', () => {
    renderStudio();

    expect(screen.queryByRole('button', { name: 'Star GBY-1' })).toBeNull();
    expect(document.querySelector('[data-open-in-tool]')).toBeNull();
  });

  it('closes the detail on Escape before the studio, and keeps the cursor', () => {
    renderStudio();

    expect(h.isEscapeEnabled).toBe(true);
    fireEvent.click(openRow(/Ship the inbox/));
    expect(h.isEscapeEnabled).toBe(false);

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    expect(detailText()).toBe('none');
    expect(h.isEscapeEnabled).toBe(true);
    expect(cursorKeys()).toEqual([linearIssue.key]);
  });

  it('opens the cursor row and focuses the composer on R when no drawer is open', async () => {
    h.records = [githubIssue];
    renderStudio();
    expect(screen.queryByTestId('detail')).toBeNull();

    press('list.reply');

    await vi.waitFor(() => expect(document.activeElement?.tagName).toBe('TEXTAREA'));
    expect(detailText()).toBe('#1');
  });

  it('stars the cursor row on S without opening the drawer', () => {
    renderStudio();

    press('list.next');
    press('list.star');

    expect(h.toggleStar.mock.calls[0]?.[0]).toMatchObject({ identifier: 'ENG-1' });
    expect(screen.queryByTestId('detail')).toBeNull();
  });

  it('keeps the selected record in the detail when the filters hide it', () => {
    renderStudio();

    fireEvent.click(screen.getByRole('option', { name: /TypeError boom/ }));
    fireEvent.change(screen.getByLabelText('Search tasks'), {
      target: { value: 'nothing matches this' },
    });

    expect(screen.getByText('No tasks match.')).toBeDefined();
    expect(detailText()).toBe('GBY-1');
  });

  it('asks where the tasks live when nothing is connected', () => {
    h.records = [];
    h.connected = [];

    renderStudio();

    screen.getByRole('heading', { name: 'Where do your tasks live?' });
  });

  it('recovers from a deep-linked source with no records through clear filters', () => {
    renderStudio({ initialProvider: 'jira' });

    expect(facet('Source', /Jira/).getAttribute('aria-current')).toBe('true');
    expect(screen.getByText('No tasks match.')).toBeDefined();

    const [clear] = screen.getAllByRole('button', { name: 'Clear filters' });
    fireEvent.click(clear as HTMLElement);

    screen.getByText('Fix the flaky test');
  });

  it('persists the source per workspace', () => {
    const first = renderStudio();

    fireEvent.click(facet('Source', /GitHub/));
    first.unmount();

    renderStudio();

    expect(facet('Source', /GitHub/).getAttribute('aria-current')).toBe('true');
    expect(screen.queryByText('Ship the inbox')).toBeNull();
  });

  it('keeps the first provider of a legacy multi-select as the source', () => {
    localStorage.setItem(
      'goodboy:inbox-kind-filter:workspace-1',
      JSON.stringify({ kindFilter: 'all', providers: ['slack', 'linear'] }),
    );

    renderStudio();

    expect(facet('Source', /Linear/).getAttribute('aria-current')).toBe('true');
    expect(screen.getByText('Ship the inbox')).toBeDefined();
    expect(screen.queryByText('ping the team')).toBeNull();
  });

  it('opens every task when the saved filter is the Slack threads of an older version', () => {
    localStorage.setItem(
      'goodboy:inbox-kind-filter:workspace-1',
      JSON.stringify({ kindFilter: 'thread', source: 'slack' }),
    );

    renderStudio();

    expect(screen.getByText('Ship the inbox')).toBeDefined();
    screen.getByText('Fix the flaky test');
    expect(screen.queryByText('No tasks match.')).toBeNull();
  });

  it('shows the has a session view', () => {
    h.records = [linkedSentryError, sentryError, linearIssue];

    renderStudio();

    fireEvent.click(facet('State', /Has a session/));

    expect(screen.getByText('RangeError boom')).toBeDefined();
    expect(screen.queryByText('TypeError boom')).toBeNull();
  });

  it('scopes the rows to the session it was opened for and names it in a token', () => {
    h.records = [linkedSentryError, sentryError, linearIssue, githubIssue];

    renderStudio({ initialSessionId: LINKED_SESSION_ID, initialRecordKey: linkedSentryError.key });

    expect(screen.getByText('Session: Fix the crash')).toBeDefined();
    expect(screen.getByText('RangeError boom')).toBeDefined();
    expect(screen.queryByText('TypeError boom')).toBeNull();
    expect(detailText()).toBe('GBY-2');
  });

  it('drops the session scope when the token is dismissed', () => {
    h.records = [linkedSentryError, sentryError, linearIssue, githubIssue];

    renderStudio({ initialSessionId: LINKED_SESSION_ID });

    fireEvent.click(
      screen.getByRole('button', { name: 'Clear the session filter: Fix the crash' }),
    );

    expect(screen.queryByText('Session: Fix the crash')).toBeNull();
    expect(screen.getByText('TypeError boom')).toBeDefined();
  });

  it('preselects the type, source and record from the open event props', () => {
    renderStudio({
      initialKind: 'error',
      initialProvider: 'sentry',
      initialRecordKey: sentryError.key,
    });

    expect(detailText()).toBe('GBY-1');
    expect(screen.getByText('TypeError boom')).toBeDefined();
    expect(screen.queryByText('Ship the inbox')).toBeNull();
  });

  it('titles the page Tasks with no count beside it when nothing is new, and marks the view in the menu', () => {
    renderStudio();

    fireEvent.click(facet('State', /^In progress/));

    expect(screen.getByRole('heading', { level: 1, name: 'Tasks' })).toBeDefined();
    expect(screen.queryByTestId('tasks-count')).toBeNull();
    expect(facet('State', /^In progress/).getAttribute('aria-current')).toBe('true');
  });

  it('orders the toolbar: whose tasks, search, then filters and grouping at the end', () => {
    renderStudio();

    const toolbar = document.querySelector<HTMLElement>('[data-slot="pane-toolbar"]');
    const children = Array.from(toolbar?.children ?? []);
    expect(children[0]?.contains(screen.getByRole('tablist', { name: 'Whose tasks' }))).toBe(true);
    expect(children[1]?.hasAttribute('data-task-search')).toBe(true);
    const end = children.at(-1);
    expect(end?.hasAttribute('data-task-view-controls')).toBe(true);
    expect(
      Array.from(end?.querySelectorAll('button') ?? []).map(
        (button) => button.getAttribute('aria-label') ?? button.textContent,
      ),
    ).toEqual(['Filters', 'Group by None']);
  });

  it('filters from one Filter menu in the header and counts the active filters on it', () => {
    renderStudio();

    expect(screen.queryByRole('complementary', { name: 'Task filters' })).toBeNull();
    fireEvent.click(facet('Source', /GitHub/));

    expect(screen.getByRole('button', { name: 'Filters, 1 active' })).toBeDefined();
    screen.getByText('Fix the flaky test');
    expect(screen.queryByText('Ship the inbox')).toBeNull();
  });

  it('dots the arrivals and says how many in the header, quietly when none arrived', () => {
    h.newKeys = new Set(['github:issue:1', 'linear:issue:1']);

    renderStudio();

    screen.getByText('2 new');
    const dotted = Array.from(document.querySelectorAll('[data-row-key]')).filter(
      (row) => row.querySelector('[data-task-new]') !== null,
    );
    expect(dotted.map((row) => row.getAttribute('data-row-key')).sort()).toEqual([
      'github:issue:1',
      'linear:issue:1',
    ]);
    cleanup();
    h.newKeys = new Set();

    renderStudio();

    expect(screen.queryByTestId('tasks-count')).toBeNull();
    expect(document.querySelector('[data-task-new]')).toBeNull();
  });
});

const groupNames = (): ReadonlyArray<string> =>
  Array.from(screen.getByRole('list', { name: 'Task items' }).querySelectorAll('h2')).map(
    (heading) => heading.textContent ?? '',
  );

const linearMany = (count: number): ReadonlyArray<InboxRecord> =>
  Array.from({ length: count }, (_, index) => ({
    ...linearIssue,
    key: `linear:issue:many-${index}`,
    identifier: `HBL-${100 + index}`,
    title: `Ledger task ${index}`,
    updatedAt: new Date(Date.UTC(2026, 7, 3, 10, 0, 0) - index * 60_000).toISOString(),
  }));

describe('InboxStudio at scale', () => {
  it('opens on every task, yours first, and For you leaves the others out', () => {
    localStorage.removeItem(VIEW_KEY);
    const updatedAt = new Date().toISOString();
    h.records = [sentryError, linkedSentryError, linearIssue, reviewRequest, githubIssue].map(
      (item) => ({ ...item, updatedAt }),
    );

    renderStudio();

    expect(screen.getByRole('tab', { name: 'All' }).getAttribute('aria-selected')).toBe('true');
    expect(groupNames()).toEqual(['For you', 'Others in your projects']);
    screen.getByText('TypeError boom');

    fireEvent.click(screen.getByRole('tab', { name: 'For you' }));

    expect(groupNames()).toEqual(['For you']);
    screen.getByText('RangeError boom');
    expect(screen.queryByText('TypeError boom')).toBeNull();
    expect(screen.queryByText('ping the team')).toBeNull();
  });

  it('groups by source, largest first, and caps a group at five rows with Show all', () => {
    saveView({ scope: 'all', groupBy: 'source' });
    h.records = [...linearMany(7), githubIssue, sentryError];

    renderStudio();

    expect(groupNames()).toEqual(['Linear', 'GitHub', 'Sentry']);
    expect(screen.queryByText('Ledger task 5')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Show all 7' }));

    expect(screen.getByText('Ledger task 6')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Show fewer' }));
    expect(screen.queryByText('Ledger task 6')).toBeNull();
  });

  it('regroups by status from the Group by menu and keeps the choice', () => {
    saveView({ scope: 'all', groupBy: 'source' });

    renderStudio();

    fireEvent.click(screen.getByRole('button', { name: 'Group by Source' }));
    expect(screen.getByRole('menuitemradio', { name: 'Source' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(document.activeElement?.textContent).toBe('People');
    fireEvent.keyDown(screen.getByRole('menu', { name: 'Group tasks by' }), { key: 'End' });
    expect(document.activeElement?.textContent).toBe('None');
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Status' }));
    expect(screen.queryByRole('menu', { name: 'Group tasks by' })).toBeNull();

    expect(groupNames()).toContain('Open');
    screen.getByRole('listbox', { name: 'Linear, Open' });
    expect(JSON.parse(localStorage.getItem(VIEW_KEY) ?? '')).toMatchObject({ groupBy: 'status' });
  });

  it('draws only a window of a large expanded group and keeps one count', () => {
    saveView({ scope: 'all', groupBy: 'source' });
    h.records = [...linearMany(300)];

    renderStudio();
    fireEvent.click(screen.getByRole('button', { name: 'Show all 300' }));

    expect(screen.getAllByRole('option').length).toBeLessThan(300);
    expect(screen.getByText('300')).toBeDefined();

    for (let step = 0; step < 41; step += 1) {
      press('list.next');
    }

    expect(cursorKeys()).toEqual(['linear:issue:many-41']);
  });

  it('moves j and k through the shown rows only, so a capped group never hides the cursor', () => {
    saveView({ scope: 'all', groupBy: 'source' });
    h.records = [...linearMany(7), githubIssue];

    renderStudio();
    for (let step = 0; step < 5; step += 1) {
      press('list.next');
    }

    expect(cursorKeys()).toEqual([githubIssue.key]);
  });

  it('opens the pane item full size and goes back to the list', () => {
    renderStudio();
    fireEvent.click(openRow(/Ship the inbox/));

    fireEvent.click(screen.getByTestId('detail-open-full'));

    expect(screen.queryByRole('list', { name: 'Task items' })).toBeNull();
    expect(detailText()).toBe('ENG-1');

    fireEvent.click(screen.getByRole('button', { name: 'Back to Tasks' }));

    expect(screen.getByRole('list', { name: 'Task items' })).toBeDefined();
    expect(detailText()).toBe('none');
    expect(document.querySelector('[data-slot="back"]')).toBeNull();
  });

  it('closes the full page on Esc and keeps the studio open', () => {
    renderStudio();
    fireEvent.click(openRow(/Ship the inbox/));
    fireEvent.click(screen.getByTestId('detail-open-full'));
    expect(h.isEscapeEnabled).toBe(false);

    pressKey({ code: 'Escape', key: 'Escape' });

    expect(screen.getByRole('list', { name: 'Task items' })).toBeDefined();
    expect(document.querySelector('[data-slot="back"]')).toBeNull();
  });

  it('puts a source that did not load in its group as one line with retry', () => {
    saveView({ scope: 'all', groupBy: 'source' });
    h.errors = { ...h.errors, jira: 'Jira answered 429: rate limited' };

    renderStudio();

    expect(groupNames()).toContain('Jira');
    screen.getByText('Jira is rate limited');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(h.refetch).toHaveBeenCalledTimes(1);
  });
});
