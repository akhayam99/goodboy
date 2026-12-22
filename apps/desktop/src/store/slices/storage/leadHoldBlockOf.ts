import type { MountId, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { isMountHeldNow } from '../../runtime/auto/mountGuard/isMountHeldNow';

export const LEAD_HOLD_REASON = 'A Lead is working on it, so it stayed';

type Params = {
  readonly sessionId: SessionId | null;
  readonly mountId: MountId | null;
  readonly isByHand: boolean;
};

export const leadHoldBlockOf = async ({
  sessionId,
  mountId,
  isByHand,
}: Params): Promise<string | null> => {
  if (sessionId === null || mountId === null) {
    return null;
  }
  const isHeld = await isMountHeldNow({ db: tauriDatabase, sessionId, mountId, isByHand });
  return isHeld ? LEAD_HOLD_REASON : null;
};
