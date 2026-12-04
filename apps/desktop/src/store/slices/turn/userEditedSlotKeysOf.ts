import type { SlotKey } from '@goodboy/core/context';
import { listContextSlotHistory } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = Readonly<{
  sessionId: SessionId;
  keys: ReadonlyArray<SlotKey>;
}>;

export const userEditedSlotKeysOf = async ({
  sessionId,
  keys,
}: Params): Promise<ReadonlyArray<SlotKey>> => {
  const latest = await Promise.all(
    keys.map(async (key) => ({
      key,
      history: await listContextSlotHistory(tauriDatabase, sessionId, key, 1),
    })),
  );
  return latest.filter(({ history }) => history[0]?.author === 'user').map(({ key }) => key);
};
