import { listAutoDelegations, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';
import { openAsksOf } from './openAsksOf';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
};

export const askCallsOf = async ({ ctx, tree }: Params): Promise<ReadonlyMap<string, string>> => {
  const delegations = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const asked = await Promise.all(
    delegations
      .filter(({ state }) => state === 'settled')
      .map(async (delegation) => ({
        id: String(delegation.id),
        call: (await openAsksOf({ ctx, tree, delegation, delegations }))[0],
      })),
  );
  return new Map(asked.flatMap(({ id, call }) => (call === undefined ? [] : [[id, call]])));
};
