import { formatSpan } from '../../../../shared/utils/time/formatSpan';
import type { BridgeFault } from '../../bridge';
import type { Link } from '../../linkOf';
import { linkWordOf } from '../../linkWordOf';
import { faultStateOf } from './faultStateOf';

type Params = {
  readonly link: Link;
  readonly fault: BridgeFault | null;
  readonly now: number;
};

export const iphoneWordOf = ({ link, fault, now }: Params): string => {
  if (link.state === 'fault' && fault !== null) {
    return faultStateOf({ fault });
  }
  const word = linkWordOf({ state: link.state });
  if (link.state !== 'offline' || link.phone === null) {
    return word;
  }
  const span = formatSpan({ from: link.phone.lastSeen, to: now });
  return span === '' ? word : `${word} ${span}`;
};
