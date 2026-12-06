import type { ComponentProps, ReactNode } from 'react';
import type { AutoLevel, PullRequestFrom } from '@goodboy/core/auto';
import type { WorkflowAutonomy, WorkflowSpendLimitMode, WorkspaceId } from '@goodboy/types';
import { AutoLimitChip } from '../../../auto/AutoLimitChip';
import type { AutoLimitKind } from '../../../auto/autoLimitCopy';
import { LevelChip } from '../../../auto/level/LevelChip';
import { openRunDefaults } from '../../../settings/openRunDefaults';
import { StartGuidanceSetting } from './StartGuidanceSetting';
import { StartRepliesChip } from './StartRepliesChip';
import type { StartFormKind } from './startFormKinds';
import type { StartAsksKind, StartGuidanceReader } from './startFormWords';
import { startSettingsOf, type StartSettingItem } from './startSettingsOf';
import { startSettingWordsOf } from './startSettingWordsOf';

type NextParams<Value> = {
  readonly next: Value;
};

type LimitView = ComponentProps<typeof AutoLimitChip>['limit'];

type Params = {
  readonly kind: StartFormKind | null;
  readonly workspaceId: WorkspaceId;
  readonly isDisabled: boolean;
  readonly where: {
    readonly node: ReactNode;
    readonly names: ReadonlyArray<string> | null;
  };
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
    readonly mode: WorkflowSpendLimitMode;
  };
  readonly replies: string;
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
  asks,
  level,
  autonomy,
  guidance,
  limit,
  replies,
  reach,
  pullRequestFrom,
}: Params): ReadonlyArray<StartSettingItem> => {
  const shown = shownLevelOf({ asks, level: level.value, autonomy: autonomy.value });
  return startSettingsOf({
    kind,
    changed: [
      ...(asks === 'level' && level.value !== level.workspaceLevel ? (['level'] as const) : []),
      ...(limit.kind !== null && !limit.view.isDefault ? (['limit'] as const) : []),
      ...(guidance.value !== null ? (['guidance'] as const) : []),
    ],
    words: startSettingWordsOf({
      level: shown,
      limitUsd: limit.view.usd,
      limitMode: limit.kind === 'autoAgent' ? 'pause' : limit.mode,
      replies,
      hasOwnGuidance: guidance.value !== null,
      projectNames: where.names,
    }),
    nodes: {
      where: where.node,
      level:
        shown === null ? null : (
          <LevelChip
            value={shown}
            reach={asks === 'level' ? reach : null}
            pullRequestFrom={asks === 'level' ? pullRequestFrom : null}
            isDisabled={isDisabled}
            hasShortcut={false}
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
      replies: <StartRepliesChip value={replies} isDisabled={isDisabled} />,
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
