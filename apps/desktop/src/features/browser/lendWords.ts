import { hostOf } from './hostOf';
import type { BrowserLend, BrowserLendReadKind } from '../../store/slices/browser-lend/types';

type OriginParams = {
  readonly origin: string;
};

type LineParams = {
  readonly lend: BrowserLend;
  readonly timeText: string;
};

type KindsParams = {
  readonly kinds: ReadonlyArray<BrowserLendReadKind>;
};

type RoleParams = {
  readonly role: string;
};

export const LEND_ROW = 'Lend this tab to the Lead';
export const TAKE_BACK_ROW = 'Take back from the Lead';
export const TAKE_BACK = 'Take back';
export const LEND_AGAIN = 'Lend again';
export const DISMISS = 'Dismiss';
export const OPEN_LEAD = 'Open the Lead';
export const TAKEN_TOAST = 'You have this tab again.';
export const LENT_MARK = 'lent to the Lead';
export const LENT_MARK_TITLE = 'Lent to the Lead';

export const originTextOf = ({ origin }: OriginParams): string => hostOf({ url: origin });

const roleTextOf = ({ role }: RoleParams): string =>
  role === '' ? 'Reader' : `${role.charAt(0).toUpperCase()}${role.slice(1)}`;

const whatTextOf = ({ kinds }: KindsParams): string => {
  if (kinds.includes('page') && kinds.includes('console')) {
    return 'the page and its console';
  }
  return kinds.includes('console') ? 'the console' : 'the page';
};

export const lendLineOf = ({ lend, timeText }: LineParams): string => {
  const origin = originTextOf({ origin: lend.origin });
  if (lend.state === 'ended') {
    return `The Lead can no longer read this tab: it left ${origin}.`;
  }
  if (lend.lastRead === null) {
    return `The Lead can read this tab while it stays on ${origin}.`;
  }
  const kinds = lend.readKinds.length === 0 ? [lend.lastRead.what] : lend.readKinds;
  return `A ${roleTextOf({ role: lend.lastRead.role })} of the Lead read ${whatTextOf({ kinds })}, last at ${timeText}.`;
};
