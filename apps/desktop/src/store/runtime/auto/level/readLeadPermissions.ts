import {
  DEFAULT_AUTO_LEVEL,
  leadPermissionsOf,
  storedPullRequestOf,
  type LeadPermissions,
} from '@goodboy/core/auto';
import { getAutoTree, getAutoTreePermissions, getWorkspaceValue, type Database } from '@goodboy/db';
import type { AutoTreeId, SessionId, WorkspaceId } from '@goodboy/types';
import { autoLevelSetting, type AutoLevelTarget } from './autoLevelSetting';

export type LeadPermissionsTarget =
  | { readonly treeId: AutoTreeId }
  | { readonly sessionId: SessionId }
  | { readonly workspaceId: WorkspaceId };

type Params = {
  readonly db: Database;
  readonly target: LeadPermissionsTarget;
};

type LeadFacts = Readonly<{
  levelTarget: AutoLevelTarget;
  leadRaw: string | null;
  spendLimitUsd: number | null;
}>;

const leadFactsOf = async ({ db, target }: Params): Promise<LeadFacts> => {
  if (!('treeId' in target)) {
    return { levelTarget: target, leadRaw: null, spendLimitUsd: null };
  }
  const tree = await getAutoTree({ db, treeId: target.treeId });
  if (tree === null) {
    throw new Error('The Lead no longer exists.');
  }
  const leadRaw = await getAutoTreePermissions({ db, treeId: target.treeId });
  return { levelTarget: { sessionId: tree.sessionId }, leadRaw, spendLimitUsd: tree.capUsd };
};

export const readLeadPermissions = async ({ db, target }: Params): Promise<LeadPermissions> => {
  const { levelTarget, leadRaw, spendLimitUsd } = await leadFactsOf({ db, target });
  const setting = await autoLevelSetting({ db, target: levelTarget });
  const defaultRaw = await getWorkspaceValue({
    db,
    workspaceId: setting.workspaceId,
    key: 'auto.permissions',
  });
  const sessionLevel =
    'sessionId' in levelTarget ? setting.value.sessions[levelTarget.sessionId] : undefined;
  return leadPermissionsOf({
    level: sessionLevel ?? setting.value.defaultLevel ?? DEFAULT_AUTO_LEVEL,
    pullRequest: storedPullRequestOf({ raw: leadRaw }) ?? storedPullRequestOf({ raw: defaultRaw }),
    spendLimitUsd,
  });
};
