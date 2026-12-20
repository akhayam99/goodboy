import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { migrate } from './runner';

type RulesRow = {
  readonly id: string;
  readonly workflow_rules: string | null;
};

type ValueRow = {
  readonly workspace_id: string;
  readonly value: string;
};

type SeedParams = {
  readonly db: Database;
  readonly id: string;
  readonly rules: string | null;
  readonly lead: string | null;
};

const seedWorkspace = async ({ db, id, rules, lead }: SeedParams): Promise<void> => {
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, workflow_rules, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, 1)`,
    [id, id, id, rules],
  );
  if (lead === null) {
    return;
  }
  await db.execute(
    `INSERT INTO workspace_values (workspace_id, key, value, updated_at)
     VALUES (?, 'auto.level', ?, 1)`,
    [id, lead],
  );
};

type RulesOfParams = {
  readonly db: Database;
  readonly id: string;
};

const rulesOf = async ({ db, id }: RulesOfParams) => {
  const rows = await db.select<RulesRow>('SELECT id, workflow_rules FROM workspaces WHERE id = ?', [
    id,
  ]);
  const text = rows[0]?.workflow_rules ?? null;
  return text === null ? null : JSON.parse(text);
};

describe('m266 one level', () => {
  it('drops the workflow copy and leaves the Lead level in place where the two differ', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 265 });
    await seedWorkspace({
      db,
      id: 'harborline',
      rules: '{"autonomy":4,"spendLimitUsd":12,"spreadByHeadroom":false}',
      lead: '{"defaultLevel":2,"sessions":{}}',
    });

    await migrate(db, migrations);

    expect(await rulesOf({ db, id: 'harborline' })).toEqual({
      spendLimitUsd: 12,
      spreadByHeadroom: false,
    });
    const lead = await db.select<ValueRow>(
      "SELECT workspace_id, value FROM workspace_values WHERE key = 'auto.level'",
    );
    expect(lead).toEqual([
      { workspace_id: 'harborline', value: '{"defaultLevel":2,"sessions":{}}' },
    ]);
  });

  it('drops the workflow copy and keeps the Lead level where the two are equal', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 265 });
    await seedWorkspace({
      db,
      id: 'northwind',
      rules: '{"autonomy":3,"spendLimitUsd":null}',
      lead: '{"defaultLevel":3}',
    });

    await migrate(db, migrations);

    expect(await rulesOf({ db, id: 'northwind' })).toEqual({ spendLimitUsd: null });
    const lead = await db.select<ValueRow>(
      "SELECT workspace_id, value FROM workspace_values WHERE key = 'auto.level'",
    );
    expect(lead).toEqual([{ workspace_id: 'northwind', value: '{"defaultLevel":3}' }]);
  });

  it('leaves a workspace without rules, without a level or with unreadable rules as it was', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 265 });
    await seedWorkspace({ db, id: 'acme', rules: null, lead: null });
    await seedWorkspace({ db, id: 'cascadia', rules: 'not json', lead: null });
    await seedWorkspace({ db, id: 'ledger-core', rules: '{"spendLimitUsd":5}', lead: null });

    await migrate(db, migrations);

    expect(await rulesOf({ db, id: 'acme' })).toBeNull();
    const cascadia = await db.select<RulesRow>(
      "SELECT id, workflow_rules FROM workspaces WHERE id = 'cascadia'",
    );
    expect(cascadia[0]?.workflow_rules).toBe('not json');
    expect(await rulesOf({ db, id: 'ledger-core' })).toEqual({ spendLimitUsd: 5 });
  });
});
