import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { tauriDatabase } from '../../../shared/lib/db';
import { addRulesToOpenRuns } from '../../../store/runtime/runGuidance/addRulesToOpenRuns';
import { normalizeWorkspaceProfile } from '../../../shared/utils/normalizeWorkspaceProfile';
import { editPostedReplyKey } from '../../resolve/editPostedReplySetting';
import { isWorkspaceOwnedOverride, pageKeys, type WorkspaceSettingField } from '../pageKeys';
import { PLAN_PAGES, type PlanPage } from './planPages';
import { effectiveValue, fieldDef, isChanged, sameValue } from './fields';
import { withInstructions } from './withInstructions';
import {
  mergeWrites,
  type WorkspaceSettingsSnapshot,
  type WorkspaceSettingsWrite,
} from './snapshot';

export type PlanScope = 'all' | PlanPage;

export type PlanItem = {
  readonly field: WorkspaceSettingField;
  readonly label: string;
  readonly from: string;
  readonly to: string;
  readonly write: Partial<WorkspaceSettingsWrite>;
  readonly undo: Partial<WorkspaceSettingsWrite>;
};

export type PagePlan = {
  readonly page: PlanPage;
  readonly items: ReadonlyArray<PlanItem>;
};

const scopePages = ({ scope }: { readonly scope: PlanScope }): ReadonlyArray<PlanPage> =>
  (scope === 'all' ? PLAN_PAGES : [scope]).filter((page) => pageKeys({ page }).length > 0);

const byPage = ({
  scope,
  itemOf,
}: {
  readonly scope: PlanScope;
  readonly itemOf: (field: WorkspaceSettingField) => PlanItem | null;
}): ReadonlyArray<PagePlan> =>
  scopePages({ scope })
    .map((page) => ({
      page,
      items: pageKeys({ page })
        .map(itemOf)
        .filter((item): item is PlanItem => item !== null),
    }))
    .filter((plan) => plan.items.length > 0);

export const copyPlan = ({
  scope,
  current,
  source,
}: {
  readonly scope: PlanScope;
  readonly current: WorkspaceSettingsSnapshot;
  readonly source: WorkspaceSettingsSnapshot;
}): ReadonlyArray<PagePlan> =>
  byPage({
    scope,
    itemOf: (field) => {
      const def = fieldDef({ field });
      const next = def.stored(source);
      const now = effectiveValue({ def, snapshot: current });
      if (next === null || sameValue(next, now)) {
        return null;
      }
      return {
        field,
        label: def.label,
        from: def.display(now),
        to: def.display(next),
        write: def.write(next),
        undo: def.write(def.stored(current)),
      };
    },
  });

export const restorePlan = ({
  scope,
  current,
}: {
  readonly scope: PlanScope;
  readonly current: WorkspaceSettingsSnapshot;
}): ReadonlyArray<PagePlan> =>
  byPage({
    scope,
    itemOf: (field) => {
      const def = fieldDef({ field });
      if (!isChanged({ def, snapshot: current })) {
        return null;
      }
      return {
        field,
        label: def.label,
        from: def.display(effectiveValue({ def, snapshot: current })),
        to: def.display(def.fallback),
        write: def.write(null),
        undo: def.write(def.stored(current)),
      };
    },
  });

export const planSize = ({ plan }: { readonly plan: ReadonlyArray<PagePlan> }): number =>
  plan.reduce((count, page) => count + page.items.length, 0);

export type ApplyState = Pick<
  AppStore,
  | 'workspaces'
  | 'workspaceOverrides'
  | 'patchWorkspaceOverrides'
  | 'updateWorkspaceProfile'
  | 'setWorkspacePermissionDefault'
  | 'saveSetting'
  | 'writeWorkspaceSettings'
>;

type ApplyParams = {
  readonly state: ApplyState;
  readonly workspaceId: WorkspaceId;
  readonly writes: ReadonlyArray<Partial<WorkspaceSettingsWrite>>;
};

export const applyWorkspaceSettings = async ({
  state,
  workspaceId,
  writes,
}: ApplyParams): Promise<void> => {
  const write = withInstructions({ state, workspaceId, write: mergeWrites({ writes }) });
  const overrides = Object.fromEntries(
    Object.entries(write.overrides).filter(([key]) => isWorkspaceOwnedOverride(key)),
  );
  const saved = normalizeWorkspaceProfile({
    profile: state.workspaces.find((candidate) => candidate.id === workspaceId)?.profile,
  });
  const profile =
    Object.keys(write.profile).length === 0
      ? null
      : normalizeWorkspaceProfile({ profile: { ...saved, ...write.profile } });
  if (saved.workingRules !== null && write.profile.workingRules === null) {
    await addRulesToOpenRuns({ db: tauriDatabase, workspaceId, rules: saved.workingRules });
  }
  const key = editPostedReplyKey({ workspaceId });
  const settings = write.editPostedReply === null ? [] : [{ key, value: write.editPostedReply }];
  const hasOverrides = Object.keys(overrides).length > 0;
  const parts = [
    hasOverrides,
    profile !== null,
    write.permissionMode !== null,
    settings.length > 0,
  ].filter((isWritten) => isWritten).length;
  if (parts > 1) {
    await state.writeWorkspaceSettings({
      workspaceId,
      overrides,
      profile,
      permissionMode: write.permissionMode,
      settings,
    });
    return;
  }
  if (hasOverrides) {
    await state.patchWorkspaceOverrides({ workspaceId, patch: overrides });
  }
  if (profile !== null) {
    await state.updateWorkspaceProfile({ workspaceId, profile });
  }
  if (write.permissionMode !== null) {
    await state.setWorkspacePermissionDefault({ workspaceId, mode: write.permissionMode });
  }
  if (write.editPostedReply !== null) {
    await state.saveSetting(key, write.editPostedReply);
  }
};
