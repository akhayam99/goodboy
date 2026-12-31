import { brandId, type WorkspaceId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { seedSlackWorkspace } from '../test-helpers/team-seeds';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { forgetLeftSlackSettings } from './forgetLeftSlackSettings';
import { deleteIntegrationBindingsForProvider } from './integration-binding';
import { setSetting } from './settings';

type DbParams = {
  readonly db: Database;
};

type LeaveParams = DbParams & {
  readonly id: string;
};

const PREFIX = 'slack.way:';

const keysLeft = async ({ db }: DbParams) =>
  (
    await db.select<{ readonly key: string }>(
      "SELECT key FROM settings WHERE key LIKE 'slack.%' OR key = 'editor.binary' ORDER BY key",
    )
  ).map(({ key }) => key);

const leave = async ({ db, id }: LeaveParams) => {
  const workspaceId = brandId<WorkspaceId>({ value: id });
  await deleteIntegrationBindingsForProvider({ db, workspaceId, provider: 'slack' });
  await forgetLeftSlackSettings({ db, prefix: PREFIX });
};

describe('forgetLeftSlackSettings', () => {
  it('forgets a person with the last workspace that holds them, and nobody else', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSlackWorkspace({ db, id: 'harborline', userId: 'U1' });
    await seedSlackWorkspace({ db, id: 'northwind', userId: 'U1' });
    await seedSlackWorkspace({ db, id: 'acme', userId: 'U2' });
    await setSetting(db, 'editor.binary', 'code');
    await setSetting(db, `${PREFIX}T-harborline:U1`, 'one');
    await setSetting(db, `${PREFIX}T-harborline:U2`, 'two');

    await leave({ db, id: 'harborline' });
    expect(await keysLeft({ db })).toEqual([
      'editor.binary',
      `${PREFIX}T-harborline:U1`,
      `${PREFIX}T-harborline:U2`,
    ]);

    await leave({ db, id: 'northwind' });
    expect(await keysLeft({ db })).toEqual(['editor.binary', `${PREFIX}T-harborline:U2`]);
  });

  it('keeps the people of a Slack whose old account does not say who it is', async () => {
    const db = await makeMigratedTestDatabase();
    await seedSlackWorkspace({ db, id: 'harborline', userId: '' });
    await setSetting(db, `${PREFIX}T-harborline:U1`, 'one');
    await setSetting(db, `${PREFIX}T-harborline-two:U1`, 'other');

    const kept = await forgetLeftSlackSettings({ db, prefix: PREFIX });

    expect(kept).toEqual([`${PREFIX}T-harborline:U1`]);
    expect(await keysLeft({ db })).toEqual([`${PREFIX}T-harborline:U1`]);
  });
});
