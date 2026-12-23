import type { CallPresenceFamily } from '@goodboy/types';
import { callAppOfLink } from './callAppOfLink';
import type { ChipCall } from './callChipTypes';

type Params = {
  readonly call: ChipCall;
  readonly family: CallPresenceFamily;
};

export const isCallOfFamily = ({ call, family }: Params): boolean => {
  if (family.kind === 'browser') {
    return true;
  }
  return callAppOfLink({ link: call.link }) === family.family;
};
