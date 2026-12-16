import type { SessionId } from '@goodboy/types';
import type { ShownMove } from './shownMove';

export const SHOWN_MOVES = new Map<SessionId, () => ReadonlyArray<ShownMove>>();
