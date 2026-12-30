// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { InboxList } from './InboxList';
import { TASK_COLUMNS } from './taskColumns';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'harborline' });

type RenderParams = {
  readonly totalCount?: number;
  readonly visibleCount?: number;
  readonly connectedCount?: number;
  readonly failureCount?: number;
  readonly isLoading?: boolean;
  readonly onClearFilters?: () => void;
};

type ListParams = {
  readonly connectedCount: number;
};

const renderList = ({
  totalCount = 2,
  visibleCount = 2,
  connectedCount = 1,
  failureCount = 0,
  isLoading = false,
  onClearFilters = vi.fn(),
}: RenderParams = {}) =>
  render(
    <InboxList
      columns={TASK_COLUMNS}
      onPointerChange={vi.fn()}
      totalCount={totalCount}
      visibleCount={visibleCount}
      connectedCount={connectedCount}
      failureCount={failureCount}
      isLoading={isLoading}
      hasFiltersActive
      workspaceId={WORKSPACE_ID}
      onClearFilters={onClearFilters}
    >
      <li>rows</li>
    </InboxList>,
  );

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('InboxList', () => {
  it('holds every group in one list on the shared task grid', () => {
    renderList();

    const list = screen.getByRole('list', { name: 'Task items' });
    expect(list.style.gridTemplateColumns).toBe('0px 16px 72px minmax(0,1fr) 16px 16px 48px 0px');
  });

  it('shows skeleton rows only until the first row arrives', () => {
    renderList({ isLoading: true, totalCount: 0, visibleCount: 0 });

    expect(screen.getByRole('status', { name: 'Loading tasks' })).toBeDefined();
  });

  it('asks where the tasks live when no tool is connected, and connects one under its row', async () => {
    renderList({ totalCount: 0, visibleCount: 0, connectedCount: 0 });

    screen.getByRole('heading', { name: 'Where do your tasks live?' });
    const rows = ['GitHub', 'GitLab', 'Jira', 'Linear', 'Sentry'];
    for (const name of rows) {
      screen.getByRole('button', { name: new RegExp(`^${name}`) });
    }
    fireEvent.click(screen.getByRole('button', { name: /^Linear/ }));
    await screen.findByRole('region', { name: 'Connect Linear' });
    fireEvent.click(screen.getByRole('button', { name: 'Close Linear' }));
    screen.getByRole('button', { name: /^Linear/ });
  });

  it('keeps the proof of a new tool on the page until it is closed', async () => {
    const listWith = ({ connectedCount }: ListParams) => (
      <InboxList
        columns={TASK_COLUMNS}
        onPointerChange={vi.fn()}
        totalCount={0}
        visibleCount={0}
        connectedCount={connectedCount}
        failureCount={0}
        isLoading={connectedCount > 0}
        hasFiltersActive={false}
        workspaceId={WORKSPACE_ID}
        onClearFilters={() => undefined}
      >
        {null}
      </InboxList>
    );
    const view = render(listWith({ connectedCount: 0 }));
    fireEvent.click(screen.getByRole('button', { name: /^Linear/ }));
    const frame = await screen.findByRole('region', { name: 'Connect Linear' });

    view.rerender(listWith({ connectedCount: 1 }));
    expect(screen.getByRole('region', { name: 'Connect Linear' })).toBe(frame);
    fireEvent.click(screen.getByRole('button', { name: 'Close Linear' }));
    screen.getByRole('status', { name: 'Loading tasks' });
  });

  it('says what will be here the first time, when connected tools return nothing', () => {
    renderList({ totalCount: 0, visibleCount: 0 });

    expect(screen.getByText('No tasks yet')).toBeDefined();
    screen.getByRole('button', { name: 'New session' });
  });

  it('offers to clear filters when they hide every item', () => {
    const onClearFilters = vi.fn();
    renderList({ visibleCount: 0, onClearFilters });

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClearFilters).toHaveBeenCalledOnce();
  });

  it('keeps the failure and the first-time state apart: a failed load never says "No tasks yet"', () => {
    renderList({ totalCount: 0, visibleCount: 0, failureCount: 1 });

    expect(screen.queryByText('No tasks yet')).toBeNull();
  });
});
