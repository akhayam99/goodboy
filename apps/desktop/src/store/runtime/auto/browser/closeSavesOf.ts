import { getAutoTree, getLatestAutoDelegationOfChild, type AutoTree } from '@goodboy/db';
import type { UserOrigin } from '@goodboy/core/auto';
import type { AgentId } from '@goodboy/types';
import type { AgentVerbContext } from '../verbContext';

type TreeParams = Readonly<{
  ctx: AgentVerbContext;
  treeId: AutoTree['id'];
  origin?: UserOrigin;
  ownText?: string;
}>;

type ChildParams = Readonly<{
  ctx: AgentVerbContext;
  childAgentId: AgentId;
}>;

const HIS_ORIGINS: ReadonlyArray<UserOrigin | undefined> = [undefined, 'operator', 'answers'];

export const closeSavesOf = async ({ ctx, treeId, origin, ownText }: TreeParams): Promise<void> => {
  if (!ctx.ports.canWorkInBrowser()) {
    return;
  }
  const isHis = HIS_ORIGINS.includes(origin) || ownText !== undefined;
  const tree = isHis ? await getAutoTree({ db: ctx.db, treeId }) : null;
  if (tree === null) {
    return;
  }
  await ctx.ports.closeSaves({ sessionId: tree.sessionId });
  await ctx.db.execute(
    `UPDATE auto_delegations SET request_json = json_remove(request_json, '$.browser.cover')
      WHERE tree_id = ? AND state = 'awaiting_confirm'
        AND json_extract(request_json, '$.browser.cover') IS NOT NULL`,
    [treeId],
  );
};

export const closeSavesOfChild = async ({ ctx, childAgentId }: ChildParams): Promise<void> => {
  const delegation = await getLatestAutoDelegationOfChild({ db: ctx.db, childAgentId });
  if (delegation !== null) {
    await closeSavesOf({ ctx, treeId: delegation.treeId });
  }
};
