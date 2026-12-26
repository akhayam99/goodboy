import { levelWithin, type AutoLevel } from '@goodboy/core/auto';
import type { ClaudePermissionMode } from '@goodboy/types';
import type { StartKind } from '../contract/vocabulary';

const READ_ONLY = 'plan' satisfies ClaudePermissionMode;

type Params = {
  readonly startKind: StartKind;
  readonly level: AutoLevel | null;
  readonly savedLevel: AutoLevel;
  readonly mode: ClaudePermissionMode | null;
};

export const startLevelOf = ({ startKind, level, savedLevel, mode }: Params): AutoLevel | null => {
  const picked = startKind === 'agentScout' ? null : level;
  if (mode === null || mode === READ_ONLY) {
    return picked;
  }
  const asked = picked ?? savedLevel;
  const lowered = levelWithin({ level: asked, chosen: mode });
  return lowered === asked ? picked : lowered;
};
