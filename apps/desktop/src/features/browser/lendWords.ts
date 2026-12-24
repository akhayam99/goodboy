import { formatClock } from '../../shared/utils/time/formatClock';
import { hostOf } from './hostOf';
import type {
  BrowserAskKind,
  BrowserLend,
  BrowserLendAsk,
  BrowserLendLastAct,
  BrowserLendReadKind,
} from '../../store/slices/browser-lend/types';

type OriginParams = {
  readonly origin: string;
};

type LineParams = {
  readonly lend: BrowserLend;
};

type AskParams = {
  readonly ask: BrowserLendAsk;
};

type AskKindParams = {
  readonly kind: BrowserAskKind;
};

type AskWaitingParams = AskParams & {
  readonly origin: string;
};

type CountParams = {
  readonly count: number;
};

type ActParams = {
  readonly act: BrowserLendLastAct;
};

type KindsParams = {
  readonly kinds: ReadonlyArray<BrowserLendReadKind>;
};

type RoleParams = {
  readonly role: string;
};

type AskVerbs = {
  readonly allow: string;
  readonly deny: string;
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
export const LET_ACT = 'Let it click and type';
export const OPEN_TAB = 'Open the tab';
export const SIGN_IN_LINE = 'The Lead does not act on a sign in page. Sign in and it continues.';
export const STOPPED_WAITING_LINE = 'The Lead stopped waiting. Nothing was pressed.';
export const MAX_ASK_FIELDS = 8;

export const originTextOf = ({ origin }: OriginParams): string => hostOf({ url: origin });

const roleTextOf = ({ role }: RoleParams): string =>
  role === '' ? 'Reader' : `${role.charAt(0).toUpperCase()}${role.slice(1)}`;

const whatTextOf = ({ kinds }: KindsParams): string => {
  if (kinds.includes('page') && kinds.includes('console')) {
    return 'the page and its console';
  }
  return kinds.includes('console') ? 'the console' : 'the page';
};

const ASK_VERBS: Readonly<Record<BrowserAskKind, AskVerbs>> = {
  click: { allow: 'Let it press', deny: "Don't press" },
  enter: { allow: 'Let it press', deny: "Don't press" },
  type: { allow: 'Let it write', deny: "Don't write" },
  choose: { allow: 'Let it pick', deny: "Don't pick" },
};

export const askVerbsOf = ({ kind }: AskKindParams): AskVerbs => ASK_VERBS[kind];

export const askQuestionOf = ({ ask }: AskParams): string => {
  if (ask.kind === 'click') {
    return `Let the Lead press "${ask.label}"?`;
  }
  if (ask.kind === 'enter') {
    return `Let the Lead press Enter in ${ask.label}?`;
  }
  if (ask.kind === 'choose') {
    return `Let the Lead pick "${ask.text ?? ''}" in ${ask.label}?`;
  }
  return `Let the Lead write this in ${ask.label}?`;
};

export const askWaitingTextOf = ({ ask, origin }: AskWaitingParams): string => {
  const host = originTextOf({ origin });
  if (ask.kind === 'click') {
    return `The Lead asks to press ${ask.label} on ${host}`;
  }
  if (ask.kind === 'enter') {
    return `The Lead asks to press Enter in ${ask.label} on ${host}`;
  }
  if (ask.kind === 'choose') {
    return `The Lead asks to pick an option in ${ask.label} on ${host}`;
  }
  return `The Lead asks to write in ${ask.label} on ${host}`;
};

export const moreFieldsTextOf = ({ count }: CountParams): string =>
  `and ${count} more ${count === 1 ? 'field' : 'fields'}`;

const actTextOf = ({ act }: ActParams): string => {
  const at = formatClock({ at: act.at });
  if (act.kind === 'type') {
    return `Typed "${act.text ?? ''}" in ${act.label}, at ${at}.`;
  }
  if (act.kind === 'choose') {
    return `Picked ${act.text ?? ''} in ${act.label}, at ${at}.`;
  }
  if (act.kind === 'scroll') {
    return `Scrolled ${act.label}, at ${at}.`;
  }
  if (act.kind === 'enter') {
    return `Pressed Enter in ${act.label}, at ${at}.`;
  }
  return `Pressed ${act.label}, at ${at}.`;
};

export const lendLineOf = ({ lend }: LineParams): string => {
  const origin = originTextOf({ origin: lend.origin });
  if (lend.state === 'ended') {
    return `The Lead can no longer read this tab: it left ${origin}.`;
  }
  if (lend.canAct) {
    if (lend.ask !== null) {
      return askQuestionOf({ ask: lend.ask });
    }
    if (lend.isAtSignIn) {
      return SIGN_IN_LINE;
    }
    if (lend.askEnd === 'turnEnded') {
      return STOPPED_WAITING_LINE;
    }
    if (lend.lastAct !== null) {
      return actTextOf({ act: lend.lastAct });
    }
    return `The Lead can click and type here while the tab stays on ${origin}. It asks before it sends, buys or deletes.`;
  }
  if (lend.lastRead === null) {
    return `The Lead can read this tab while it stays on ${origin}.`;
  }
  const kinds = lend.readKinds.length === 0 ? [lend.lastRead.what] : lend.readKinds;
  return `A ${roleTextOf({ role: lend.lastRead.role })} of the Lead read ${whatTextOf({ kinds })}, last at ${formatClock({ at: lend.lastRead.at })}.`;
};
