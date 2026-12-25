import type { ClaudePermissionMode } from '@goodboy/types';
import { MODE_STRICTNESS } from './modeSupport';

type Params = {
  readonly modes: readonly [ClaudePermissionMode, ...ReadonlyArray<ClaudePermissionMode>];
};

export const stricterModeOf = ({ modes: [first, ...rest] }: Params): ClaudePermissionMode =>
  rest.reduce<ClaudePermissionMode>(
    (strictest, mode) => (MODE_STRICTNESS[mode] < MODE_STRICTNESS[strictest] ? mode : strictest),
    first,
  );
