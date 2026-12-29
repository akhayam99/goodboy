import { brandId, type WorkspaceId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { deleteIntegrationBindingsForProvider } from '../queries/integration-binding';
import { deleteWorkspace } from '../queries/workspace';
import { mergeWorkspaces } from '../queries/workspace-merge';
import { seedSlackWorkspace } from '../test-helpers/team-seeds';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { migrate } from './runner';

const HARBORLINE = brandId<WorkspaceId>({ value: 'harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'northwind' });
const TEAM_TABLES = ['team_marks', 'team_channels', 'team_agent_writes'] as const;

type RowsParams = {
  readonly db: Database;
  readonly userId: string;
  readonly teamId?: string;
};

const writeRows = async ({ db, userId, teamId = 'T-harborline' }: RowsParams): Promise<void> => {
  const person = ['slack', teamId, userId];
  await db.execute(
    `INSERT INTO team_marks
       (id, source, team_id, user_id, channel_id, thread_ts, kind, last_ts, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'C1', '1.000000', 'later', '1.000000', 1, 1)`,
    [`m-${teamId}-${userId}`, ...person],
  );
  await db.execute(
    `INSERT INTO team_channels
       (id, source, team_id, user_id, channel_id, start_ts, read_ts, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'C1', '1.000000', '0', 1, 1)`,
    [`c-${teamId}-${userId}`, ...person],
  );
  await db.execute(
    `INSERT INTO team_agent_writes
       (id, source, team_id, user_id, channel_id, thread_ts, after_ts, read_ts, kind, name, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'C1', '1.000000', '1.000000', '0', 'reply', 'implementer', 1, 1)`,
    [`w-${teamId}-${userId}`, ...person],
  );
};

const peopleLeft = async ({ db }: Pick<RowsParams, 'db'>) =>
  Promise.all(
    TEAM_TABLES.map(async (table) =>
      (
        await db.select<{ readonly who: string }>(
          `SELECT team_id || ' ' || user_id AS who FROM ${table} ORDER BY who`,
        )
      ).map((row) => row.who),
    ),
  );

const inEveryTable = (...people: ReadonlyArray<string>) => TEAM_TABLES.map(() => people);

type DisconnectParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

const disconnect = ({ db, workspaceId }: DisconnectParams) =>
  deleteIntegrationBindingsForProvider({ db, workspaceId, provider: 'slack' });

describe('m273 team', () => {
  it('adds the tables to a database left at m272 and keeps the connection it finds', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 272 });
    await seedSlackWorkspace({ db, id: HARBORLINE, userId: 'U1' });

    await migrate(db, migrations);

    expect(await db.select('SELECT id FROM integration_bindings')).toEqual([
      { id: 'slack-harborline' },
    ]);
    await writeRows({ db, userId: 'U1' });
    await disconnect({ db, workspaceId: HARBORLINE });
    expect(await peopleLeft({ db })).toEqual(inEveryTable());
  });

  it('adds the tables to an empty database left at m272', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 272 });

    await migrate(db, migrations);

    expect(await peopleLeft({ db })).toEqual(inEveryTable());
  });

  it('keeps one mark of a kind per thread and only the kinds it knows', async () => {
    const db = await makeMigratedTestDatabase();
    await writeRows({ db, userId: 'U1' });

    await expect(db.execute("UPDATE team_marks SET kind = 'starred'")).rejects.toThrow(/CHECK/);
    await expect(
      db.execute(
        "INSERT INTO team_marks SELECT 'again', source, team_id, user_id, channel_id, thread_ts, kind, last_ts, until, 2, 2 FROM team_marks",
      ),
    ).rejects.toThrow(/UNIQUE/);
  });
});

describe('the rows of a person who leaves', () => {
  it('stay while another workspace holds the same person, and go with the last one', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSlackWorkspace({ db, id: HARBORLINE, userId: 'U1' });
    await seedSlackWorkspace({ db, id: NORTHWIND, userId: 'U1' });
    await writeRows({ db, userId: 'U1' });

    await disconnect({ db, workspaceId: HARBORLINE });
    expect(await peopleLeft({ db })).toEqual(inEveryTable('T-harborline U1'));

    await disconnect({ db, workspaceId: NORTHWIND });
    expect(await peopleLeft({ db })).toEqual(inEveryTable());
  });

  it('leave the rows of another person on the same Slack and of the same person on another', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSlackWorkspace({ db, id: HARBORLINE, userId: 'U1' });
    await seedSlackWorkspace({ db, id: NORTHWIND, userId: 'U2' });
    await seedSlackWorkspace({ db, id: 'acme', userId: 'U1', teamId: 'T-acme' });
    await writeRows({ db, userId: 'U1' });
    await writeRows({ db, userId: 'U2' });
    await writeRows({ db, userId: 'U1', teamId: 'T-acme' });

    await disconnect({ db, workspaceId: HARBORLINE });

    expect(await peopleLeft({ db })).toEqual(inEveryTable('T-acme U1', 'T-harborline U2'));
  });

  it('go when the workspace is deleted', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSlackWorkspace({ db, id: HARBORLINE, userId: 'U1' });
    await writeRows({ db, userId: 'U1' });

    await deleteWorkspace({ db, id: HARBORLINE });

    expect(await peopleLeft({ db })).toEqual(inEveryTable());
  });

  it('stay when the workspace is merged into another', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSlackWorkspace({ db, id: HARBORLINE, userId: 'U1' });
    await db.execute(
      "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('northwind', 'n', 'n', 1, 1)",
    );
    await writeRows({ db, userId: 'U1' });

    await mergeWorkspaces({ db, sourceWorkspaceIds: [HARBORLINE], targetWorkspaceId: NORTHWIND });

    expect(await peopleLeft({ db })).toEqual(inEveryTable('T-harborline U1'));
  });

  it('stay while a connection to the same Slack does not say who it is', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSlackWorkspace({ db, id: HARBORLINE, userId: 'U1' });
    await seedSlackWorkspace({ db, id: NORTHWIND, userId: '' });
    await writeRows({ db, userId: 'U1' });

    await disconnect({ db, workspaceId: HARBORLINE });
    expect(await peopleLeft({ db })).toEqual(inEveryTable('T-harborline U1'));

    await disconnect({ db, workspaceId: NORTHWIND });
    expect(await peopleLeft({ db })).toEqual(inEveryTable());
  });

  it('keep the marks of the old key when another key takes its place, until the Slack goes', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSlackWorkspace({ db, id: HARBORLINE, userId: 'U1' });
    await writeRows({ db, userId: 'U1' });

    await db.execute("UPDATE integration_bindings SET config = json_set(config, '$.userId', 'U2')");
    expect(await peopleLeft({ db })).toEqual(inEveryTable('T-harborline U1'));

    await disconnect({ db, workspaceId: HARBORLINE });
    expect(await peopleLeft({ db })).toEqual(inEveryTable());
  });

  it('do not stop a connection with a broken config from going', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSlackWorkspace({ db, id: HARBORLINE, userId: 'U1' });
    await writeRows({ db, userId: 'U1' });
    await db.execute("UPDATE integration_bindings SET config = '{'");

    await disconnect({ db, workspaceId: HARBORLINE });

    expect(await db.select('SELECT id FROM integration_bindings')).toEqual([]);
  });
});
