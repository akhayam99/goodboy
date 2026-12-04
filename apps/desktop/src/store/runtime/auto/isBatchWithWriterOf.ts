import {
  isAutoWriterRole,
  parseAutoDelegationRole,
  type DelegateChildSpec,
} from '@goodboy/core/auto';
import { getAutoArtifact, getAutoDelegation } from '@goodboy/db';
import { brandId, type ArtifactId, type AutoDelegationId } from '@goodboy/types';
import type { AgentVerbContext } from './verbContext';

type BatchParams = {
  readonly ctx: AgentVerbContext;
  readonly children: ReadonlyArray<DelegateChildSpec>;
};

type ChildParams = {
  readonly ctx: AgentVerbContext;
  readonly child: DelegateChildSpec;
};

const roleNameOf = async ({ ctx, child }: ChildParams): Promise<string | null> => {
  if (child.role !== null) {
    return child.role;
  }
  if (child.retryOf !== null) {
    const original = await getAutoDelegation({
      db: ctx.db,
      delegationId: brandId<AutoDelegationId>({ value: child.retryOf }),
    });
    return original?.role ?? null;
  }
  if (child.revises !== null) {
    const artifact = await getAutoArtifact({
      db: ctx.db,
      artifactId: brandId<ArtifactId>({ value: child.revises.artifactId }),
    });
    return artifact?.ownerRole ?? null;
  }
  return null;
};

export const isBatchWithWriterOf = async ({ ctx, children }: BatchParams): Promise<boolean> => {
  for (const child of children) {
    const role = parseAutoDelegationRole({ role: await roleNameOf({ ctx, child }) });
    if (role !== null && isAutoWriterRole({ role })) {
      return true;
    }
  }
  return false;
};
