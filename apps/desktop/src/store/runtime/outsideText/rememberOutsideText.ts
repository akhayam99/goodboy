import type { SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SliceDeps } from '../../slice-types';
import { loadOutsideGoal } from './loadOutsideGoal';
import { mergeOutsideTexts } from './mergeOutsideTexts';
import { readOutsideGoal } from './readOutsideGoal';
import { readOwnGoal } from './readOwnGoal';
import type { OutsideGoal, OutsideText } from './types';
import { writeOutsideGoal } from './writeOutsideGoal';

type Params = Pick<SliceDeps, 'get'> & {
  readonly sessionId: SessionId;
  readonly texts: ReadonlyArray<OutsideText>;
};

export const rememberOutsideText = async ({
  get,
  sessionId,
  texts,
}: Params): Promise<OutsideGoal | null> => {
  if (texts.length === 0) {
    return loadOutsideGoal({ get, sessionId });
  }
  const [before, own] = await Promise.all([
    readOutsideGoal({ db: tauriDatabase, sessionId }),
    readOwnGoal({ db: tauriDatabase, sessionId }),
  ]);
  const outside: OutsideGoal = {
    own,
    texts: mergeOutsideTexts({ texts: [...(before?.texts ?? []), ...texts] }),
  };
  await writeOutsideGoal({ sessionId, outside });
  await get().loadSessionSlots(sessionId);
  return outside;
};
