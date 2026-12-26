import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ListGrid } from '@goodboy/ui';
import type { InboxRecord } from '../../types';
import { TaskGroupRows } from './TaskGroupRows';
import type { TaskLine } from './taskLine';
import { TASK_COLUMNS } from './taskColumns';
import { sourceFailureOf } from '../../sourceFailureOf';

const { rowRenders } = vi.hoisted(() => ({ rowRenders: { current: 0 } }));

vi.mock('../../../../shared/hooks/useNow', () => ({
  useNow: () => {
    rowRenders.current += 1;
    return Date.parse('2026-10-16T09:00:00.000Z');
  },
}));

const NOW = Date.parse('2026-10-16T09:00:00.000Z');

const record = (index: number): InboxRecord => ({
  key: `github:issue:${index}`,
  provider: 'github',
  kind: 'issue',
  identifier: `#${500 + index}`,
  title: `Webhook retry ${index}`,
  state: 'open',
  stateLabel: 'Open',
  updatedAt: new Date(NOW - index * 60_000).toISOString(),
  url: '',
  context: 'payments-api',
  payload: {
    provider: 'github',
    kind: 'issue',
    issue: {
      number: 500 + index,
      title: '',
      body: '',
      url: '',
      state: 'OPEN',
      labels: [],
      updatedAt: '',
    },
    sessionId: null,
  },
});

const many = (count: number): ReadonlyArray<InboxRecord> =>
  Array.from({ length: count }, (_, index) => record(index));

const THREE = many(3);

const onSelect = vi.fn();
const onActivate = vi.fn();
const onToggleStar = vi.fn();
const starOf = () => false;

type RenderParams = {
  readonly records?: ReadonlyArray<InboxRecord>;
  readonly isExpanded?: boolean;
  readonly selectedKey?: string | null;
  readonly cursorKey?: string | null;
  readonly lines?: ReadonlyArray<TaskLine>;
  readonly onExpand?: () => void;
  readonly onCollapse?: () => void;
};

const group = ({
  records = THREE,
  isExpanded = false,
  selectedKey = null,
  cursorKey = null,
  lines = [],
  onExpand = vi.fn(),
  onCollapse = vi.fn(),
}: RenderParams = {}) => (
  <ListGrid label="Task items" columns={TASK_COLUMNS} isGrouped>
    <TaskGroupRows
      label="GitHub"
      records={records}
      isExpanded={isExpanded}
      canCollapse
      lines={lines}
      selectedKey={selectedKey}
      cursorKey={cursorKey}
      onExpand={onExpand}
      onCollapse={onCollapse}
      onSelect={onSelect}
      onActivate={onActivate}
      starOf={starOf}
      onToggleStar={onToggleStar}
    />
  </ListGrid>
);

beforeEach(() => {
  rowRenders.current = 0;
});

afterEach(cleanup);

describe('TaskGroupRows', () => {
  it('names the group with its count and shows every row of a small group', () => {
    render(group());

    expect(screen.getByRole('heading', { name: 'GitHub' })).toBeDefined();
    expect(screen.getByText('3')).toBeDefined();
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Show all/ })).toBeNull();
  });

  it('caps a group at five rows and offers Show all, the count on the label', () => {
    const onExpand = vi.fn();
    render(group({ records: many(38), onExpand }));

    expect(screen.getAllByRole('option')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Show all 38' }));
    expect(onExpand).toHaveBeenCalledOnce();
  });

  it('shows every row once expanded, with Show fewer to fold it back', () => {
    const onCollapse = vi.fn();
    render(group({ records: many(38), isExpanded: true, onCollapse }));

    expect(screen.getAllByRole('option')).toHaveLength(38);
    fireEvent.click(screen.getByRole('button', { name: 'Show fewer' }));
    expect(onCollapse).toHaveBeenCalledOnce();
  });

  it('draws Show all as a row of the grid, its words in the title column', () => {
    render(group({ records: many(38) }));

    const foot = screen.getByRole('button', { name: 'Show all 38' });
    expect(foot.hasAttribute('data-list-grid-row')).toBe(true);
    expect(
      foot
        .querySelector('[data-task-group-foot]')
        ?.closest('[data-list-grid-cell]')
        ?.getAttribute('data-list-grid-cell'),
    ).toBe('title');
  });

  it('heads a status group with the source mark and the status word, named by both', () => {
    render(
      <ListGrid label="Task items" columns={TASK_COLUMNS} isGrouped>
        <TaskGroupRows
          label="Open"
          name="GitHub, Open"
          provider="github"
          records={THREE}
          isExpanded={false}
          canCollapse
          selectedKey={null}
          cursorKey={null}
          onExpand={vi.fn()}
          onCollapse={vi.fn()}
          onSelect={onSelect}
          onActivate={onActivate}
          starOf={starOf}
          onToggleStar={onToggleStar}
        />
      </ListGrid>,
    );

    const heading = screen.getByRole('heading', { name: 'Open' });
    const mark = heading.previousElementSibling;
    expect(mark?.hasAttribute('data-list-grid-group-mark')).toBe(true);
    expect(mark?.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('GitHub');
    screen.getByRole('listbox', { name: 'GitHub, Open' });
  });

  it('draws a window of a large expanded group and keeps one count', () => {
    render(group({ records: many(312), isExpanded: true, cursorKey: 'github:issue:40' }));

    expect(screen.getAllByRole('option').length).toBeLessThan(312);
    expect(screen.getByText('312')).toBeDefined();
    expect(screen.queryByText('41 of 312')).toBeNull();
    expect(document.querySelector('[data-row-key="github:issue:40"]')).not.toBeNull();
    expect(
      screen.getByRole('listbox', { name: 'GitHub' }).getAttribute('aria-activedescendant'),
    ).toBe('inbox-option-github_issue_40');
  });

  it('puts a source that did not load in a notice with a Retry button', () => {
    const onAction = vi.fn();
    render(
      group({
        lines: [
          {
            key: 'linear',
            failure: sourceFailureOf({ name: 'Linear', message: 'HTTP 429' }),
            onAction,
          },
        ],
      }),
    );

    expect(screen.getByText('Linear is rate limited').textContent).toBe('Linear is rate limited');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onAction).toHaveBeenCalledOnce();
  });

  it('reads Reconnect for a 401 and keeps the raw line behind Details', () => {
    const onAction = vi.fn();
    render(
      group({
        lines: [
          {
            key: 'sentry',
            failure: sourceFailureOf({ name: 'Sentry', message: 'The token was refused (401).' }),
            onAction,
          },
        ],
      }),
    );

    expect(screen.getByText('Reconnect Sentry').textContent).toBe('Reconnect Sentry');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByText('The token was refused (401).')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByRole('button', { name: 'Details' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
    expect(onAction).toHaveBeenCalledOnce();
  });

  it('puts the notice of a source that did not load under its group title, in the flow of the rows', () => {
    render(
      group({
        lines: [
          {
            key: 'sentry',
            failure: sourceFailureOf({ name: 'Sentry', message: 'The token was refused (401).' }),
            onAction: vi.fn(),
          },
        ],
      }),
    );

    const heading = screen.getByRole('heading', { name: 'GitHub' });
    const failure = document.querySelector('[data-task-failure="sentry"]');
    if (failure === null) {
      throw new Error('The failure notice is not drawn.');
    }
    expect(heading.compareDocumentPosition(failure) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    const firstRow = screen.getAllByRole('option')[0];
    if (firstRow === undefined) {
      throw new Error('The group draws no row.');
    }
    expect(failure.compareDocumentPosition(firstRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('re-renders only the rows that gain or lose the selection', () => {
    const view = render(group({ selectedKey: 'github:issue:0' }));
    rowRenders.current = 0;

    view.rerender(group({ selectedKey: 'github:issue:1' }));

    expect(rowRenders.current).toBe(2);
  });
});
