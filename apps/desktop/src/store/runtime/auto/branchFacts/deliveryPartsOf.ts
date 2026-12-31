import {
  isUsableMount,
  type LeadDeliveryPart,
  type PickableMount,
  type MountPullRequestFact,
} from '@goodboy/core/auto';
import { userActsLineOf, type UserActsScope } from '@goodboy/core/auto/user-acts';
import type { AutoOutboxRow, AutoTree } from '@goodboy/db';
import { askCallsOf } from '../asks/askCallsOf';
import { isPlaceMount } from '../mount/isPlaceMount';
import { buildDeliveryMessage } from '../buildDeliveryMessage';
import { finishedMountsOf } from './finishedMountsOf';
import { isMergedWaivedOf } from './isMergedWaivedOf';
import { userActsOf } from './userActsOf';
import type { AgentVerbContext } from '../verbContext';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
  readonly nowMs?: number;
};

type ScopeParams = {
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly finishedIds: ReadonlyArray<string>;
};

const actsScopeOf = ({ mounts, finishedIds }: ScopeParams): UserActsScope => {
  const named = mounts
    .filter((mount) => isUsableMount({ mount }) && !isPlaceMount({ mount }))
    .flatMap((mount) => (mount.mountName == null ? [] : [mount]));
  return {
    finishedNames: named
      .filter((mount) => finishedIds.includes(mount.id))
      .map((mount) => mount.mountName ?? ''),
    liveNames: named
      .filter((mount) => !finishedIds.includes(mount.id))
      .map((mount) => mount.mountName ?? ''),
  };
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
      .filter((mount) => isUsableMount({ mount }) && !isPlaceMount({ mount }))
      .map(async (mount): Promise<ReadonlyArray<MountPullRequestFact>> => {
        const pullRequest = await ctx.ports.readKnownPullRequest({
          sessionId: tree.sessionId,
          mountId: mount.id,
          branch: mount.branch,
        });
        return pullRequest === null
          ? []
          : [{ mountId: mount.id, mountName: mount.mountName, pullRequest }];
      }),
  );
  const isWaived = await isMergedWaivedOf({ db: ctx.db, tree });
  const finished = isWaived
    ? []
    : await finishedMountsOf({ ports: ctx.ports, sessionId: tree.sessionId, mounts });
  const finishedIds = finished.map((entry) => entry.mountId);
  const acts = await userActsOf({ db: ctx.db, tree, mounts, untilMs: nowMs });
  const branchLines =
    (await ctx.ports.readBranchLines?.({ sessionId: tree.sessionId, mounts })) ?? '';
  return buildDeliveryMessage({
    db: ctx.db,
    tree,
    rows,
    mounts,
    branchLines,
    pullRequests: known.flat(),
    finishedIds,
    askCalls: await askCallsOf({ ctx, tree }),
    userActsLine: userActsLineOf({ acts, isWaived, scope: actsScopeOf({ mounts, finishedIds }) }),
    nowMs,
  });
};
