import { describe, expect, it } from 'vitest';
import type { OverrideSettings } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { getWorkspaceOverrides } from '../queries/settings-overrides';
import { seedWorkspaceOverrides } from '../test-helpers/seedWorkspaceOverrides';
import { migrate } from './runner';
import { migrations } from './index';

const HARBORLINE = nextWorkspaceId();

type Database = Awaited<ReturnType<typeof makeMigratedTestDatabase>>;

type DbParams = {
  readonly db: Database;
};

const seedWorkspace = async ({ db }: DbParams): Promise<void> => {
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('${HARBORLINE}', 'Harborline', 'harborline', 1, 1)`,
  );
};

const overridesOf = async ({ db }: DbParams): Promise<OverrideSettings> => {
  const overrides = await getWorkspaceOverrides(db, HARBORLINE);
  if (overrides === null) {
    throw new Error('workspace missing');
  }
  return overrides;
};

describe('m259 model weights', () => {
  it('keeps a workspace that existed before the column with no moved weights', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 258 });
    await seedWorkspace({ db });

    await migrate(db, migrations);

    expect((await overridesOf({ db })).modelWeights).toBeNull();
  });

  it('saves the weights a user moved, reads them back and clears them', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db });
    const before = await overridesOf({ db });
    const moved = { 'anthropic:opus-5.5': 'standard', 'google:gemini-3.8-flash': 'light' } as const;

    await seedWorkspaceOverrides({
      db,
      workspaceId: HARBORLINE,
      overrides: { ...before, modelWeights: moved },
    });
    const saved = await overridesOf({ db });
    await seedWorkspaceOverrides({
      db,
      workspaceId: HARBORLINE,
      overrides: { ...before, modelWeights: null },
    });
    const cleared = await overridesOf({ db });

    expect(saved.modelWeights).toEqual(moved);
    expect(cleared.modelWeights).toBeNull();
  });

  it('drops a stored entry that is not a known weight and keeps the rest', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db });
    await db.execute(
      `UPDATE workspaces SET model_weights = '{"anthropic:opus-5.5":"heavy","openai:gpt-5.5":"huge","":"light"}' WHERE id = '${HARBORLINE}'`,
    );

    expect((await overridesOf({ db })).modelWeights).toEqual({ 'anthropic:opus-5.5': 'heavy' });
  });

  it('reads damaged stored text as no moved weights', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db });
    await db.execute(`UPDATE workspaces SET model_weights = 'not json' WHERE id = '${HARBORLINE}'`);

    expect((await overridesOf({ db })).modelWeights).toBeNull();
  });
});
