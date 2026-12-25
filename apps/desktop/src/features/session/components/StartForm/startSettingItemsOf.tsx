import type { ComponentProps, ReactNode } from 'react';
import type { AutoLevel, PullRequestFrom } from '@goodboy/core/auto';
import type { WorkspaceId } from '@goodboy/types';
import { AutoLimitChip } from '../../../auto/AutoLimitChip';
import type { AutoLimitKind } from '../../../auto/autoLimitCopy';
import { LevelChip } from '../../../auto/level/LevelChip';
import type { ModeHold } from '../../../../shared/hooks/useModeHold';
import { openRunDefaults } from '../../../settings/openRunDefaults';
import { StartGuidanceSetting } from './StartGuidanceSetting';
import type { StartFormKind } from './startFormKinds';
import { startSettingsOf, type StartSettingItem } from './startSettingsOf';

type NextParams<Value> = {
  readonly next: Value;
};

type LimitView = ComponentProps<typeof AutoLimitChip>['limit'];

type Params = {
  readonly kind: StartFormKind | null;
  readonly workspaceId: WorkspaceId;
  readonly isDisabled: boolean;
  readonly isGuidanceShown: boolean;
  readonly where: ReactNode;
  readonly workflow: ReactNode;
  readonly level: {
    readonly value: AutoLevel;
    readonly workspaceLevel: AutoLevel;
    readonly hold: ModeHold;
    readonly onPick: (params: NextParams<AutoLevel>) => void;
  };
  readonly guidance: {
    readonly value: string | null;
    readonly onPick: (params: NextParams<string | null>) => void;
  };
  readonly limit: {
    readonly view: LimitView;
    readonly kind: AutoLimitKind | null;
  };
  readonly reach: string;
  readonly pullRequestFrom: PullRequestFrom;
};

export const startSettingItemsOf = ({
  kind,
  workspaceId,
  isDisabled,
  isGuidanceShown,
  where,
  workflow,
  level,
  guidance,
  limit,
  reach,
  pullRequestFrom,
}: Params): ReadonlyArray<StartSettingItem> => {
  const isLevelChanged = level.value !== level.workspaceLevel;
  return startSettingsOf({
    kind,
    changed: [
      ...(isLevelChanged ? (['level'] as const) : []),
      ...(limit.kind !== null && !limit.view.isDefault ? (['limit'] as const) : []),
      ...(guidance.value !== null ? (['guidance'] as const) : []),
    ],
    nodes: {
      where,
      workflow,
      level: (
        <LevelChip
          value={level.value}
          reach={reach}
          pullRequestFrom={pullRequestFrom}
          hold={level.hold}
          isDisabled={isDisabled}
          hasShortcut={false}
          isChanged={isLevelChanged}
          onPick={level.onPick}
        />
      ),
      limit:
        limit.kind === null ? null : (
          <AutoLimitChip
            limit={limit.view}
            kind={limit.kind}
            isDisabled={isDisabled}
            onChangeDefault={openRunDefaults}
          />
        ),
      guidance: isGuidanceShown ? (
        <StartGuidanceSetting
          workspaceId={workspaceId}
          picked={guidance.value}
          isDisabled={isDisabled}
          onPick={guidance.onPick}
        />
      ) : null,
    },
  });
};
