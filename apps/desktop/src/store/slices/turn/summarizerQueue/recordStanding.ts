import { STANDING_SLOT } from '@goodboy/core/context';
import { writeStanding } from '@goodboy/db/write-standing';
import type { IsoDateTime, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';

type Params = {
  readonly sessionId: SessionId;
  readonly text: string | null | undefined;
  readonly at: IsoDateTime;
};

export const recordStanding = async ({ sessionId, text, at }: Params): Promise<void> => {
  if (text == null) {
    return;
  }
  await writeStanding({ db: tauriDatabase, sessionId, key: STANDING_SLOT, text, at });
};
