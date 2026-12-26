import { beforeEach, describe, expect, it } from 'vitest';
import type { OverrideSettings, WorkspaceProfile } from '@goodboy/types';
import { aWorkspace, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import type { Database } from '../client';
import { getWorkspaceOverrides } from './settings-overrides';
import { getSetting } from './settings';
import { getWorkspaceById, insertWorkspace } from './workspace';
import { writeWorkspaceSettings } from './workspace-settings';

const HARBORLINE = aWorkspace({ name: 'Harborline', slug: 'harborline' });

const PROFILE: WorkspaceProfile = {
  roles: ['Designer'],
  aboutWork: null,
  workingRules: null,
  explainMore: [],
};

const EVERY_KEY: OverrideSettings = {
  ...EMPTY_OVERRIDES,
  defaultBranchPrefix: 'hl',
  defaultVerbosity: 'brief',
  attributionFooter: false,
  resolveOnGithub: true,
  replyVoice: 'terse',
  afterMerge: 'local-and-origin',
};

let db: Database;

beforeEach(async () => {
  db = await makeMigratedTestDatabase();
  await insertWorkspace({ db, workspace: HARBORLINE });
});

describe('writing the settings of a workspace at once', () => {
  it('knows the column of every setting and reads back what it wrote', async () => {
    await writeWorkspaceSettings({
      db,
      workspaceId: HARBORLINE.id,
      overrides: EVERY_KEY,
      profile: PROFILE,
      permissionMode: 'plan',
      settings: [{ key: 'reply.edit', value: '0' }],
    });

    expect(await getWorkspaceOverrides(db, HARBORLINE.id)).toEqual(EVERY_KEY);
    const stored = await getWorkspaceById({ db, id: HARBORLINE.id });
    expect(stored?.profile).toEqual(PROFILE);
    expect(stored?.defaultPermissionMode).toBe('plan');
    expect(await getSetting(db, 'reply.edit')).toBe('0');
  });

  it('writes nothing for a workspace that is gone', async () => {
    await expect(
      writeWorkspaceSettings({
        db,
        workspaceId: aWorkspace({ slug: 'northwind' }).id,
        overrides: { defaultVerbosity: 'brief' },
        profile: null,
        permissionMode: null,
        settings: [{ key: 'reply.edit', value: '0' }],
      }),
    ).rejects.toThrow("isn't here any more");
    expect(await getSetting(db, 'reply.edit')).toBeNull();
  });
});
