import { beforeEach, describe, expect, it } from 'vitest';
import {
  brandId,
  type PermissionRuleScope,
  type ProjectId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { listHoldingRules } from './permission-rules';

const HARBORLINE = brandId<WorkspaceId>({ value: 'harborline' });
const SESSION = brandId<SessionId>({ value: 'session-ledger' });
const LEDGER = brandId<ProjectId>({ value: 'ledger-core' });

type Seed = Readonly<{
  id: string;
  scope?: PermissionRuleScope;
  owner?: string;
  decision?: 'allow' | 'deny' | 'ask';
  priority?: number;
  updatedAt?: string;
  args?: string | null;
}>;

type SaveParams = {
  readonly db: Database;
  readonly seed: Seed;
};

const saveRule = ({ db, seed }: SaveParams): Promise<unknown> => {
  const {
    id,
    scope = 'global',
    owner = null,
    decision = 'deny',
    priority = 0,
    updatedAt = '2027-01-01T08:00:00.000Z',
    args = 'git push',
  } = seed;
  return db.execute(
    `INSERT INTO permission_rules
       (id, scope, workspace_id, project_id, session_id, pattern_tool, pattern_args_matcher,
        decision, priority, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'Bash', ?, ?, ?, '2027-01-01T08:00:00.000Z', ?)`,
    [
      id,
      scope,
      scope === 'workspace' ? owner : null,
      scope === 'project' ? owner : null,
      scope === 'session' ? owner : null,
      args,
      decision,
      priority,
      updatedAt,
    ],
  );
};

let db: Database;

beforeEach(async () => {
  db = await makeMigratedTestDatabase();
  await db.execute('PRAGMA foreign_keys = OFF', []);
});

type ListParams = {
  readonly projectId?: ProjectId | null;
};

const idsOf = async ({ projectId = LEDGER }: ListParams = {}): Promise<ReadonlyArray<string>> =>
  (await listHoldingRules({ db, workspaceId: HARBORLINE, sessionId: SESSION, projectId })).map(
    ({ id }) => id,
  );

describe('listHoldingRules', () => {
  it('reads the rules of every scope that applies, and no other', async () => {
    const seeds: ReadonlyArray<Seed> = [
      { id: 'a-everywhere' },
      { id: 'b-workspace', scope: 'workspace', owner: 'harborline' },
      { id: 'c-project', scope: 'project', owner: 'ledger-core' },
      { id: 'd-session', scope: 'session', owner: 'session-ledger' },
      { id: 'other-workspace', scope: 'workspace', owner: 'northwind' },
      { id: 'other-project', scope: 'project', owner: 'notify-relay' },
      { id: 'other-session', scope: 'session', owner: 'session-relay' },
    ];
    for (const seed of seeds) {
      await saveRule({ db, seed });
    }

    expect(await idsOf()).toEqual(['a-everywhere', 'b-workspace', 'c-project', 'd-session']);
  });

  it('leaves the project rules out when the project is not known', async () => {
    await saveRule({ db, seed: { id: 'project', scope: 'project', owner: 'ledger-core' } });
    await saveRule({ db, seed: { id: 'everywhere' } });

    expect(await idsOf({ projectId: null })).toEqual(['everywhere']);
  });

  it('never returns an allow rule', async () => {
    await saveRule({ db, seed: { id: 'allow', decision: 'allow', priority: 9 } });

    expect(await idsOf()).toEqual([]);
  });

  it('puts a deny before an ask, then the higher priority, then the newer one', async () => {
    const seeds: ReadonlyArray<Seed> = [
      { id: 'ask', decision: 'ask', priority: 9 },
      { id: 'deny-old' },
      { id: 'deny-new', updatedAt: '2027-01-02T08:00:00.000Z' },
      { id: 'deny-high', priority: 5 },
    ];
    for (const seed of seeds) {
      await saveRule({ db, seed });
    }

    expect(await idsOf()).toEqual(['deny-high', 'deny-new', 'deny-old', 'ask']);
  });

  it('gives back the whole rule, with no command when it names none', async () => {
    await saveRule({
      db,
      seed: { id: 'every', scope: 'workspace', owner: 'harborline', args: null },
    });

    expect(
      await listHoldingRules({
        db,
        workspaceId: HARBORLINE,
        sessionId: SESSION,
        projectId: null,
      }),
    ).toEqual([
      {
        id: 'every',
        scope: 'workspace',
        workspaceId: 'harborline',
        pattern: { tool: 'Bash' },
        decision: 'deny',
        priority: 0,
        createdAt: '2027-01-01T08:00:00.000Z',
        updatedAt: '2027-01-01T08:00:00.000Z',
      },
    ]);
  });
});
