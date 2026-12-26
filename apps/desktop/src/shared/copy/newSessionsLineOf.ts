import type { ClaudePermissionMode } from '@goodboy/types';
import { modeCopyOf } from './modeCopy';

type Params = {
  readonly mode: ClaudePermissionMode;
};

export const newSessionsLineOf = ({ mode }: Params): string =>
  `New sessions start with ${modeCopyOf({ mode }).label}.`;
