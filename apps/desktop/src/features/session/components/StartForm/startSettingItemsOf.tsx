import type { ComponentProps, ReactNode } from 'react';
import type { AutoLevel, PullRequestFrom } from '@goodboy/core/auto';
import type { WorkflowAutonomy, WorkspaceId } from '@goodboy/types';
import { AutoLimitChip } from '../../../auto/AutoLimitChip';
import type { AutoLimitKind } from '../../../auto/autoLimitCopy';
import { LevelChip } from '../../../auto/level/LevelChip';
import { openRunDefaults } from '../../../settings/openRunDefaults';
import { StartGuidanceSetting } from './StartGuidanceSetting';
import type { StartFormKind } from './startFormKinds';
import type { StartAsksKind, StartGuidanceReader } from './startFormWords';
import { startSettingsOf, type StartSettingItem } from './startSettingsOf';

type NextParams<Value> = {
  readonly next: Value;
};

type LimitView = ComponentProps<typeof AutoLimitChip>['limit'];

type Params = {
  readonly kind: StartFormKind | null;
  readonly workspaceId: WorkspaceId;
  readonly isDisabled: boolean;
  readonly where: ReactNode;
  readonly workflow: ReactNode;
  readonly asks: StartAsksKind | null;
  readonly level: {
    readonly value: AutoLevel;
    readonly workspaceLevel: AutoLevel;
    readonly onPick: (params: NextParams<AutoLevel>) => void;
  };
  readonly autonomy: {
    readonly value: WorkflowAutonomy;
    readonly onPick: (params: NextParams<WorkflowAutonomy>) => void;
  };
  readonly guidance: {
    readonly value: string | null;
    readonly reader: StartGuidanceReader;
    readonly onPick: (params: NextParams<string | null>) => void;
  };
  readonly limit: {
    readonly view: LimitView;
    readonly kind: AutoLimitKind | null;
  };
  readonly reach: string;
  readonly pullRequestFrom: PullRequestFrom;
};

type ShownLevelParams = {
  readonly asks: StartAsksKind | null;
  readonly level: AutoLevel;
  readonly autonomy: WorkflowAutonomy;
};

const shownLevelOf = ({ asks, level, autonomy }: ShownLevelParams): AutoLevel | null => {
  if (asks === null) {
    return null;
  }
  return asks === 'level' ? level : autonomy;
};

export const startSettingItemsOf = ({
  kind,
  workspaceId,
  isDisabled,
  where,
  workflow,
  asks,
  level,
  autonomy,
  guidance,
  limit,
  reach,
  pullRequestFrom,
}: Params): ReadonlyArray<StartSettingItem> => {
  const shown = shownLevelOf({ asks, level: level.value, autonomy: autonomy.value });
  const isLevelChanged = asks === 'level' && level.value !== level.workspaceLevel;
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
      level:
        shown === null ? null : (
          <LevelChip
            value={shown}
            reach={asks === 'level' ? reach : null}
            pullRequestFrom={asks === 'level' ? pullRequestFrom : null}
            isDisabled={isDisabled}
            hasShortcut={false}
            isChanged={isLevelChanged}
            onPick={asks === 'level' ? level.onPick : autonomy.onPick}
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
      guidance: (
        <StartGuidanceSetting
          workspaceId={workspaceId}
          picked={guidance.value}
          reader={guidance.reader}
          isDisabled={isDisabled}
          onPick={guidance.onPick}
        />
      ),
    },
  });
};
