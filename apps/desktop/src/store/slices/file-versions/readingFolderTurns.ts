import type { SessionId } from '@goodboy/types';

export const readingFolderTurns = new Map<SessionId, Promise<void>>();
