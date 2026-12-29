import { OUTSIDE_TEXT_SLOT } from '@goodboy/core/context';
import { writeContextSlotQuietly } from '@goodboy/db/write-context-slot-quietly';
import type { SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import type { OutsideGoal } from './types';

type Params = {
  readonly sessionId: SessionId;
  readonly outside: OutsideGoal | null;
};

export const writeOutsideGoal = ({ sessionId, outside }: Params): Promise<void> =>
  writeContextSlotQuietly({
    db: tauriDatabase,
    sessionId,
    key: OUTSIDE_TEXT_SLOT,
    value: outside === null ? null : JSON.stringify(outside),
  });
