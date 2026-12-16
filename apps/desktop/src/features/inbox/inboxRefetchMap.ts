import type { WorkspaceId } from '@goodboy/types';

export const INBOX_REFETCHES = new Map<WorkspaceId, Set<() => void>>();
