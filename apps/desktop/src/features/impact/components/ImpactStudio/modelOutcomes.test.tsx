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
const COLUMN = { name: 'Green first time' } as const;
const MODEL_KEYS = { 'claude-sonnet-5-5': 'sonnet-5.5', 'claude-haiku-5-5': 'haiku-5.5' } as const;

type Model = keyof typeof MODEL_KEYS;

const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' });

type SpanSeed = {
  readonly db: Database;
  readonly id: string;
  readonly model: Model;
  readonly role?: string;
  readonly endedAt?: number;
};

const seedSpan = async ({
  db,
  id,
  model,
  role = 'implementer',
  endedAt = NOW - 60_000,
}: SpanSeed): Promise<void> => {
  await db.execute(
    `INSERT INTO agent_turn_spans
       (run_id, workspace_id, step_role, provider, model, effort, started_at, ended_at,
        end_reason, cost_usd)
     VALUES (?, ?, ?, 'anthropic', ?, 'medium', ?, ?, 'succeeded', 0.5)`,
    [id, WORKSPACE_ID, role, model, endedAt - 60_000, endedAt],
  );
};

type JobsSeed = {
  readonly db: Database;
  readonly prefix: string;
  readonly model: Model;
  readonly count: number;
  readonly green: number;
  readonly endedAt?: number;
};

const seedJobs = async ({
  db,
  prefix,
  model,
  count,
  green,
  endedAt = NOW - 60_000,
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
        JSON.stringify({ provider: 'anthropic', model: MODEL_KEYS[model] }),
        JSON.stringify({
          verified: { changedLines: 20, checksRun: { verdict: index < green ? 'green' : 'red' } },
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
    await seedSpan({ db, id: `run-${id}`, model, endedAt });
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
  await seedSpan({ db, id: 'run-sonnet', model: 'claude-sonnet-5-5' });
  await seedSpan({ db, id: 'run-haiku', model: 'claude-haiku-5-5' });
  await seedSpan({ db, id: 'run-scout', model: 'claude-haiku-5-5', role: 'scout' });
  useAppStore.setState({ workspaces: [workspace], currentWorkspaceId: WORKSPACE_ID });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type OpenParams = {
  readonly role: 'Implementer' | 'Scout';
};

const openRole = async ({ role }: OpenParams): Promise<HTMLElement> => {
  const toggle = await screen.findByRole('button', { name: `${role} models` });
  if (toggle.getAttribute('aria-expanded') === 'false') {
    fireEvent.click(toggle);
  }
  return screen.findByRole('table', { name: `${role} models` });
};

const openAgents = (): void => {
  render(<ImpactStudio workspaceId={WORKSPACE_ID} onClose={vi.fn()} />);
  fireEvent.click(screen.getByRole('tab', { name: 'Agents' }));
};

const lastCellsOf = (table: HTMLElement): ReadonlyArray<string | null | undefined> =>
  within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell').at(-1)?.textContent)
    .sort();

describe('Impact, the first checks of each model', () => {
  it('shows how many jobs were green first time, and a dash where nothing was checked', async () => {
    const db = storySqlite();
    await seedJobs({ db, prefix: 'a', model: 'claude-sonnet-5-5', count: 12, green: 8 });
    openAgents();

    const table = await openRole({ role: 'Implementer' });
    await within(table).findByRole('columnheader', COLUMN);
    expect(lastCellsOf(table)).toEqual(['-', '8 of 12 jobs']);
  });

  it('has no column for a role with no checked job', async () => {
    const db = storySqlite();
    await seedJobs({ db, prefix: 'a', model: 'claude-haiku-5-5', count: 1, green: 1 });
    openAgents();
    await within(await openRole({ role: 'Implementer' })).findByText('1 of 1 job');

    const table = await openRole({ role: 'Scout' });

    expect(within(table).queryByRole('columnheader', COLUMN)).toBeNull();
  });

  it('reads nothing before the tab opens, draws no figure while it reads, and drops a late answer', async () => {
    const db = storySqlite();
    await seedJobs({ db, prefix: 'new', model: 'claude-sonnet-5-5', count: 1, green: 1 });
    await seedJobs({
      db,
      prefix: 'old',
      model: 'claude-sonnet-5-5',
      count: 1,
      green: 0,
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
    const reading = await openRole({ role: 'Implementer' });
    expect(within(reading).queryByRole('columnheader', COLUMN)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: '7 days' }));
    await waitFor(() => expect(held).toHaveLength(2));
    held[1]?.();
    const table = await openRole({ role: 'Implementer' });
    await within(table).findByText('1 of 1 job');
    held[0]?.();
    await act(async () => undefined);

    expect(lastCellsOf(await openRole({ role: 'Implementer' }))).toEqual(['-', '1 of 1 job']);
  });

  it('keeps the roles when the check results fail, and reads them again on retry', async () => {
    await seedJobs({
      db: storySqlite(),
      prefix: 'a',
      model: 'claude-sonnet-5-5',
      count: 1,
      green: 1,
    });
    injectDbFault({ match: OUTCOMES_SQL });
    openAgents();

    const retry = await screen.findByRole('button', { name: /retry/i });
    const table = await openRole({ role: 'Implementer' });
    expect(within(table).queryByRole('columnheader', COLUMN)).toBeNull();
    fireEvent.click(retry);

    await within(table).findByText('1 of 1 job');
  });
});
