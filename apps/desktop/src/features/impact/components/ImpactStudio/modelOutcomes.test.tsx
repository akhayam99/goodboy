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
vi.mock('../../../chat/turn', async () =>
  (await import('../../../../store/storyHarness')).turnModuleMock(),
);
vi.mock('../../../permissions/permissions', async () =>
  (await import('../../../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../providers/providers', async () =>
  (await import('../../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../providers/routing', async () =>
  (await import('../../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../budget/budget', async () =>
  (await import('../../../../store/storyHarness')).budgetModuleMock(),
);
vi.mock('../../../workflows/workflows', async () =>
  (await import('../../../../store/storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../worktree/worktree', async () =>
  (await import('../../../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../../shared/lib/repo', async () =>
  (await import('../../../../store/storyHarness')).repoModuleMock(),
);
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Database } from '@goodboy/db';
import { seedAutoSession, seedAutoTree } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ImpactStudio } from './index';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const DAY_MS = 86_400_000;
const NOW = Date.now();
const OUTCOMES_SQL = /FROM auto_delegations d/;
const TABLE = { name: 'Job results by model' } as const;
const RANKING_NOTE = /This isn't a ranking/;
const HISTORY_NOTE = /Agent turns are kept for 30 days/;

const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' });

type JobsSeed = {
  readonly db: Database;
  readonly prefix: string;
  readonly model: string;
  readonly count: number;
  readonly green?: number;
  readonly endedAt?: number;
  readonly hasChecks?: boolean;
  readonly hasMoved?: boolean;
  readonly costUsd?: number;
};

const seedJobs = async ({
  db,
  prefix,
  model,
  count,
  green = count,
  endedAt = NOW - 60_000,
  hasChecks = true,
  hasMoved = false,
  costUsd = 0.5,
}: JobsSeed): Promise<void> => {
  for (let index = 0; index < count; index += 1) {
    const id = `${prefix}-${index}`;
    await db.execute(
      `INSERT INTO auto_delegations
         (id, tree_id, generation, request_id, request_hash, batch_id, slot, child_agent_id,
          first_attempt_id, role, request_json, target_json, routing_json, state, outcome,
          deadline_at, result_json, created_at, settled_at)
       VALUES (?, 'tree-1', 1, ?, 'h', ?, 0, ?, ?, 'implementer', '{}', ?, ?, 'settled',
               'completed', 0, ?, ?, ?)`,
      [
        id,
        id,
        id,
        id,
        `${id}-1`,
        JSON.stringify({ mountId: 'mount-ledger-core', branch: `fix/${id}` }),
        JSON.stringify({
          provider: 'anthropic',
          model,
          ...(hasMoved && { failovers: ['Moved to Codex'] }),
        }),
        JSON.stringify({
          verified: {
            changedLines: 20,
            ...(hasChecks && { checksRun: { verdict: index < green ? 'green' : 'red' } }),
          },
          cost: { usd: costUsd },
        }),
        endedAt - 60_000,
        endedAt,
      ],
    );
    await db.execute(
      `INSERT INTO auto_attempts
         (id, delegation_id, tree_id, generation, ordinal, state, outcome, run_id, started_at,
          ended_at)
       VALUES (?, ?, 'tree-1', 1, 1, 'ended', 'completed', ?, ?, ?)`,
      [`${id}-1`, id, `run-${id}`, endedAt - 60_000, endedAt],
    );
  }
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await seedAutoSession({ db });
  await seedAutoTree({ db });
  useAppStore.setState({ workspaces: [workspace], currentWorkspaceId: WORKSPACE_ID });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const openAgents = (): void => {
  render(<ImpactStudio workspaceId={WORKSPACE_ID} onClose={vi.fn()} />);
  fireEvent.click(screen.getByRole('tab', { name: 'Agents' }));
};

type RowParams = {
  readonly table: HTMLElement;
  readonly model: string;
};

const cellsOf = ({ table, model }: RowParams): ReadonlyArray<string> => {
  const row = table.querySelector<HTMLElement>(`[data-outcome="implementer//${model}"]`);
  return row === null
    ? []
    : within(row)
        .getAllByRole('cell')
        .slice(1)
        .map((cell) => cell.textContent ?? '');
};

describe('Impact, Results by model', () => {
  it('shows a share with its count and range from ten jobs, and says when there are too few', async () => {
    const db = storySqlite();
    await seedJobs({ db, prefix: 'a', model: 'claude-sonnet-5-5', count: 10, green: 8 });
    await seedJobs({ db, prefix: 'b', model: 'claude-haiku-5-5', count: 9 });
    openAgents();

    const table = await screen.findByRole('table', TABLE);
    expect(cellsOf({ table, model: 'claude-sonnet-5-5' })).toEqual([
      '10',
      '80%8 of 10, likely 49% to 94%',
      '0%0 of 10',
      '0',
      '$0.6310 jobs',
    ]);
    expect(cellsOf({ table, model: 'claude-haiku-5-5' })).toEqual([
      '9',
      'Not enough data9 of 10 jobs needed',
      'Not enough data9 of 10 jobs needed',
      '0',
      'Not enough data9 of 10 jobs needed',
    ]);
    screen.getByText(RANKING_NOTE);
    screen.getByText('Checks count for 19 of 19 jobs.');
  });

  it('never shows an unknown cost as zero', async () => {
    const db = storySqlite();
    await seedJobs({ db, prefix: 'a', model: 'claude-sonnet-5-5', count: 12, costUsd: 0 });
    openAgents();

    const table = await screen.findByRole('table', TABLE);
    expect(cellsOf({ table, model: 'claude-sonnet-5-5' })[4]).toBe(
      'Not enough data0 of 10 jobs needed',
    );
  });

  it('says where to tick checks only when no job has a verdict, and counts the moved jobs apart', async () => {
    const db = storySqlite();
    await seedJobs({ db, prefix: 'a', model: 'claude-sonnet-5-5', count: 2, hasChecks: false });
    await seedJobs({ db, prefix: 'm', model: 'claude-sonnet-5-5', count: 1, hasMoved: true });
    openAgents();

    await screen.findByText(
      'Checks count for 0 of 2 jobs. Tick scripts as Auto checks in the project settings to measure this. 1 job moved between models and is left out.',
    );
  });

  it('shows an empty state when no job finished in the window', async () => {
    await seedJobs({
      db: storySqlite(),
      prefix: 'old',
      model: 'claude-sonnet-5-5',
      count: 1,
      endedAt: NOW - 40 * DAY_MS,
    });
    openAgents();

    await screen.findByText('No finished jobs in this window');
    expect(screen.queryByRole('table', TABLE)).toBeNull();
    expect(screen.queryByText(HISTORY_NOTE)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'All time' }));
    await screen.findByRole('table', TABLE);
    screen.getByText(HISTORY_NOTE);
  });

  it('reads nothing before the tab opens, shows no figure while it reads, and drops a late answer', async () => {
    const db = storySqlite();
    await seedJobs({ db, prefix: 'new', model: 'claude-sonnet-5-5', count: 1 });
    await seedJobs({
      db,
      prefix: 'old',
      model: 'claude-haiku-5-5',
      count: 1,
      endedAt: NOW - 20 * DAY_MS,
    });
    const select = db.select.bind(db);
    const held: Array<() => void> = [];
    vi.spyOn(db, 'select').mockImplementation(async (sql, params) => {
      if (OUTCOMES_SQL.test(sql)) {
        await new Promise<void>((resolve) => held.push(resolve));
      }
      return select(sql, params);
    });
    render(<ImpactStudio workspaceId={WORKSPACE_ID} onClose={vi.fn()} />);
    await screen.findByRole('tab', { name: 'Agents' });
    expect(held).toHaveLength(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Agents' }));
    await waitFor(() => expect(held).toHaveLength(1));
    screen.getByRole('status', { name: 'Loading job results' });
    expect(screen.queryByText(/Not enough data|No finished jobs|Checks count for/)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: '7 days' }));
    await waitFor(() => expect(held).toHaveLength(2));
    held[1]?.();
    const table = await screen.findByRole('table', TABLE);
    held[0]?.();
    await act(async () => undefined);

    expect(cellsOf({ table, model: 'claude-sonnet-5-5' })[0]).toBe('1');
    expect(cellsOf({ table, model: 'claude-haiku-5-5' })).toEqual([]);
  });

  it('keeps By role when the job results fail, and reads them again on retry', async () => {
    await seedJobs({
      db: storySqlite(),
      prefix: 'a',
      model: 'claude-sonnet-5-5',
      count: 1,
    });
    injectDbFault({ match: OUTCOMES_SQL });
    openAgents();

    const retry = await screen.findByRole('button', { name: /retry/i });
    await screen.findByText('No agent turns in this window');
    expect(screen.queryByText(/Not enough data|No finished jobs/)).toBeNull();
    fireEvent.click(retry);

    await screen.findByRole('table', TABLE);
  });
});
