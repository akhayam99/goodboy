import {
  isUsableMount,
  type LeadDeliveryPart,
  type MountPullRequestFact,
} from '@goodboy/core/auto';
import type { AutoOutboxRow, AutoTree } from '@goodboy/db';
import { buildDeliveryMessage } from '../buildDeliveryMessage';
import type { AgentVerbContext } from '../verbContext';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
};

export const deliveryPartsOf = async ({
  ctx,
  tree,
  rows,
}: Params): Promise<ReadonlyArray<LeadDeliveryPart>> => {
  const mounts = await ctx.ports.loadMounts({ sessionId: tree.sessionId });
  const known = await Promise.all(
    mounts
      .filter((mount) => isUsableMount({ mount }))
      .map(async (mount): Promise<ReadonlyArray<MountPullRequestFact>> => {
        const pullRequest = await ctx.ports.readKnownPullRequest({
          sessionId: tree.sessionId,
          mountId: mount.id,
        });
        return pullRequest === null
          ? []
          : [{ mountId: mount.id, mountName: mount.mountName, pullRequest }];
      }),
  );
  const divergedLine = (await ctx.ports.readDivergedLine?.({ mounts })) ?? '';
  return buildDeliveryMessage({
    db: ctx.db,
    tree,
    rows,
    mounts,
    divergedLine,
    pullRequests: known.flat(),
    nowMs: ctx.now(),
  });
};
