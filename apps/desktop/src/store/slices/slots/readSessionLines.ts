import { STANDING_SLOT } from '@goodboy/core/context';
import { listSlotsOfSessions } from '@goodboy/db';
import type { ContextSlot, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly sessionIds: ReadonlyArray<SessionId>;
};

const LINE_KEYS = [STANDING_SLOT, 'last_output_summary'];

export const readSessionLines = ({
  sessionIds,
}: Params): Promise<ReadonlyMap<SessionId, ReadonlyArray<ContextSlot>>> =>
  listSlotsOfSessions({ db: tauriDatabase, sessionIds, keys: LINE_KEYS });
