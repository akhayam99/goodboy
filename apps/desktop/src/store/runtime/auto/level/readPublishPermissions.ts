import type { LeadPermissionValue } from '@goodboy/core/auto';
import type { Database } from '@goodboy/db';
import type { AutoTreeId } from '@goodboy/types';
import { readLeadPermissions } from './readLeadPermissions';

export type PublishPermissions = Readonly<{
  push: LeadPermissionValue<'push'>;
  forcePush: LeadPermissionValue<'forcePush'>;
  pullRequest: LeadPermissionValue<'pullRequest'>;
}>;

const ASK_ALL: PublishPermissions = { push: 'ask', forcePush: 'ask', pullRequest: 'ask' };

type Params = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
};

const readRows = async ({ db, treeId }: Params): Promise<PublishPermissions> => {
  const { rows } = await readLeadPermissions({ db, target: { treeId } });
  return { push: rows.push, forcePush: rows.forcePush, pullRequest: rows.pullRequest };
};

export const readPublishPermissions = ({ db, treeId }: Params): Promise<PublishPermissions> =>
  readRows({ db, treeId }).catch((): PublishPermissions => ASK_ALL);
