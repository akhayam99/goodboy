import type { WorktreeFilesListener } from './types';

export const worktreeFileListeners = new Map<string, Set<WorktreeFilesListener>>();
