import type { CallPresenceSnapshot } from '@goodboy/types';
import { AD_HOC_UID_PREFIX } from './adHocUidPrefix';
import { adhocCallOf } from './adhocCallOf';
import type { ChipCall } from './callChipTypes';

type Params = {
  readonly call: ChipCall;
  readonly presence: CallPresenceSnapshot | null;
  readonly now: number;
};

export const isCallStillOn = ({ call, presence, now }: Params): boolean => {
  if (!call.id.startsWith(AD_HOC_UID_PREFIX)) {
    return now < call.end;
  }
  if (presence === null || !presence.isWatching) {
    return false;
  }
  return presence.families.some(
    (family) => family.phase === 'present' && adhocCallOf({ family }).id === call.id,
  );
};
