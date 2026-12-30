import type { Database } from '../client';

type SlackWorkspaceParams = {
  readonly db: Database;
  readonly id: string;
  readonly userId: string;
  readonly teamId?: string;
  readonly followed?: ReadonlyArray<string>;
};

export const seedSlackWorkspace = async ({
  db,
  id,
  userId,
  teamId = 'T-harborline',
  followed = [],
}: SlackWorkspaceParams): Promise<void> => {
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
    [id, id, id],
  );
  await db.execute(
    `INSERT INTO integration_credentials (id, provider, label, account, created_at, updated_at)
     VALUES (?, 'slack', 'Harborline', '', 1, 1)`,
    [`key-${id}`],
  );
  await db.execute(
    `INSERT INTO integration_bindings
       (id, workspace_id, project_id, provider, credential_id, config, created_at, updated_at)
     VALUES (?, ?, NULL, 'slack', ?, ?, 1, 1)`,
    [
      `slack-${id}`,
      id,
      `key-${id}`,
      JSON.stringify({
        teamId,
        userId,
        followedChannels: followed.map((channelId) => ({ id: channelId, name: channelId })),
      }),
    ],
  );
};
