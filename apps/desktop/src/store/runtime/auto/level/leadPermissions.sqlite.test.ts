import { describe, expect, it } from 'vitest';
import { AUTO_LEVELS, LEAD_PERMISSION_PRESETS } from '@goodboy/core/auto';
import { setWorkspaceValue } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { makeAutoWorld, WORLD_TREE } from '../testing/autoWorld';
import { readLeadPermissions } from './readLeadPermissions';
import { writeAutoLevel } from './writeAutoLevel';

const tree = { treeId: WORLD_TREE };
const workspace = { workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }) };

describe('Lead permissions in the database', () => {
  it.each(AUTO_LEVELS)('reads a session at level %s as the rows of that level', async (level) => {
    const { db } = await makeAutoWorld();
    await writeAutoLevel({ db, target: { sessionId: AUTO_SEED_SESSION }, level });
    const permissions = await readLeadPermissions({ db, target: tree });
    expect(permissions.rows).toEqual({
      ...LEAD_PERMISSION_PRESETS[level],
      pullRequest: level >= 3 ? 'allow' : 'ask',
    });
    expect(permissions.level).toBe(level);
    expect(permissions.spendLimitUsd).toBe(5);
    expect(permissions.locked).toContain('mergeIsYou');
  });

  it('follows the workspace level for a session without its own', async () => {
    const { db } = await makeAutoWorld();
    await writeAutoLevel({ db, target: workspace, level: 4 });
    const permissions = await readLeadPermissions({ db, target: tree });
    expect(permissions.level).toBe(4);
    expect(permissions.rows.forcePush).toBe('ownBranch');
  });

  it('takes the pull request row from the Settings threshold, never from a row an older build stored', async () => {
    const { db } = await makeAutoWorld();
    await writeAutoLevel({ db, target: { sessionId: AUTO_SEED_SESSION }, level: 4 });
    await setWorkspaceValue({
      db,
      ...workspace,
      key: 'auto.permissions',
      value: JSON.stringify({ pullRequest: 'ask', push: 'ask' }),
    });
    await db.execute('UPDATE auto_trees SET permissions = ? WHERE id = ?', [
      JSON.stringify({ pullRequest: 'ask' }),
      WORLD_TREE,
    ]);

    const fromThreshold = await readLeadPermissions({ db, target: tree });
    expect(fromThreshold.rows.pullRequest).toBe('allow');
    expect(fromThreshold.rows.push).toBe('whenChecksPass');

    await db.execute('UPDATE auto_trees SET permissions = ? WHERE id = ?', [
      JSON.stringify({ pullRequest: 'allow' }),
      WORLD_TREE,
    ]);
    await setWorkspaceValue({ db, ...workspace, key: 'reach.pullRequest', value: '"never"' });

    const neverOpens = await readLeadPermissions({ db, target: tree });
    expect(neverOpens.rows.pullRequest).toBe('ask');
  });

  it('refuses a read for a Lead that no longer exists', async () => {
    const { db } = await makeAutoWorld();
    const gone = { treeId: brandId<typeof WORLD_TREE>({ value: 'tree-gone' }) };
    await expect(readLeadPermissions({ db, target: gone })).rejects.toThrow('no longer exists');
  });
});
