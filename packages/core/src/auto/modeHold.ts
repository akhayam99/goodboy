import type { ClaudePermissionMode } from '@goodboy/types';
import { stricterModeOf } from '../permissions/stricterModeOf';
import { AUTO_LEVELS, toolModeOfLevel, type AutoLevel } from './level';

type ChosenParams = {
  readonly workspaceMode: ClaudePermissionMode | null;
  readonly sessionMode: ClaudePermissionMode;
};

type HoldParams = {
  readonly level: AutoLevel;
  readonly chosen: ClaudePermissionMode;
};

const NO_HOLD = 'bypassPermissions' satisfies ClaudePermissionMode;

export const chosenModeOf = ({
  workspaceMode,
  sessionMode,
}: ChosenParams): ClaudePermissionMode => {
  const isFromLevel = AUTO_LEVELS.some((level) => toolModeOfLevel({ level }) === sessionMode);
  return stricterModeOf({ modes: [workspaceMode ?? NO_HOLD, isFromLevel ? NO_HOLD : sessionMode] });
};

export const toolModeWithin = ({ level, chosen }: HoldParams): ClaudePermissionMode =>
  stricterModeOf({ modes: [toolModeOfLevel({ level }), chosen] });

export const levelWithin = ({ level, chosen }: HoldParams): AutoLevel =>
  [...AUTO_LEVELS]
    .reverse()
    .find(
      (candidate) =>
        candidate <= level &&
        toolModeWithin({ level: candidate, chosen }) === toolModeOfLevel({ level: candidate }),
    ) ?? AUTO_LEVELS[0];

export const heldModeOf = ({ level, chosen }: HoldParams): ClaudePermissionMode | null =>
  toolModeWithin({ level, chosen }) === toolModeOfLevel({ level }) ? null : chosen;
