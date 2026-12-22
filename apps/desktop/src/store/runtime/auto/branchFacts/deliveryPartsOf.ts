import {
  isUsableMount,
  type LeadDeliveryPart,
  type MountPullRequestFact,
} from '@goodboy/core/auto';
import { userActsLineOf } from '@goodboy/core/auto/user-acts';
import type { AutoOutboxRow, AutoTree } from '@goodboy/db';
import { buildDeliveryMessage } from '../buildDeliveryMessage';
import { finishedMountIdsOf } from './finishedMountIdsOf';
import { userActsOf } from './userActsOf';
import type { AgentVerbContext } from '../verbContext';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
  readonly nowMs?: number;
};

export const deliveryPartsOf = async ({
  ctx,
  tree,
  rows,
  nowMs = ctx.now(),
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
  const finishedIds = await finishedMountIdsOf({
    ports: ctx.ports,
    sessionId: tree.sessionId,
    mounts,
  });
  const acts = await userActsOf({ db: ctx.db, tree, mounts, untilMs: nowMs });
  const divergedLine = (await ctx.ports.readDivergedLine?.({ mounts })) ?? '';
  return buildDeliveryMessage({
    db: ctx.db,
    tree,
    rows,
    mounts,
    divergedLine,
    pullRequests: known.flat(),
    finishedIds,
    userActsLine: userActsLineOf({ acts }),
    nowMs,
  });
};
