import { formatClock } from '../../shared/utils/time/formatClock';
import { hostOf } from './hostOf';
import type {
  BrowserAskEnd,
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
export const SIGN_IN_LINE = 'This page wants a sign in. Do it yourself, then ask again.';
export const STOPPED_WAITING_LINE = 'The Lead stopped waiting. Nothing was pressed.';
const NO_BUTTON_NAME = 'a button with no name';
const NO_FIELD_NAME = 'a field with no name';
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

const ASK_END_LINES: Readonly<Record<BrowserAskEnd, string>> = {
  turnEnded: STOPPED_WAITING_LINE,
  pageMoved: 'The page moved on. Nothing was pressed.',
  pageChanged: 'The page changed, so the Lead stopped. Look at it before you ask again.',
  controlGone: 'The control is gone. Nothing was pressed.',
  covered: 'Something covers the control. Nothing was pressed.',
  pageSlow: 'The page was slow. Look at it before you ask again.',
  failed: 'It did not go through. Nothing was pressed.',
};

const isButtonAsk = ({ ask }: AskParams): boolean => ask.kind === 'click';

const nameTextOf = ({ ask }: AskParams): string => {
  if (ask.label === '') {
    return isButtonAsk({ ask }) ? NO_BUTTON_NAME : NO_FIELD_NAME;
  }
  const named = `"${ask.label}"`;
  return ask.also === null ? named : `${named} (named "${ask.also}")`;
};

const sendsToOf = ({ ask }: AskParams): string => (ask.to === null ? '' : ` to "${ask.to}"`);

export const askQuestionOf = ({ ask }: AskParams): string => {
  const target = nameTextOf({ ask });
  const sends = sendsToOf({ ask });
  if (ask.kind === 'click') {
    return `Let the Lead press ${target}${sends === '' ? '' : ` and send${sends}`}?`;
  }
  if (ask.kind === 'enter') {
    return `Let the Lead press Enter in ${target}${sends === '' ? '' : ` and send${sends}`}?`;
  }
  if (ask.kind === 'choose') {
    return `Let the Lead pick "${ask.text ?? ''}" in ${target}?`;
  }
  return `Let the Lead write this in ${target}?`;
};

export const askWaitingTextOf = ({ ask, origin }: AskWaitingParams): string => {
  const host = originTextOf({ origin });
  const target = nameTextOf({ ask });
  if (ask.kind === 'click') {
    return `The Lead asks to press ${target} on ${host}`;
  }
  if (ask.kind === 'enter') {
    return `The Lead asks to press Enter in ${target} on ${host}`;
  }
  if (ask.kind === 'choose') {
    return `The Lead asks to pick an option in ${target} on ${host}`;
  }
  return `The Lead asks to write in ${target} on ${host}`;
};

export const moreFieldsTextOf = ({ count }: CountParams): string =>
  `and ${count} more ${count === 1 ? 'field' : 'fields'}`;

const actTextOf = ({ act }: ActParams): string => {
  const at = formatClock({ at: act.at });
  const field = act.label === '' ? NO_FIELD_NAME : act.label;
  if (act.kind === 'type') {
    return `Typed "${act.text ?? ''}" in ${field}, at ${at}.`;
  }
  if (act.kind === 'choose') {
    return `Picked ${act.text ?? ''} in ${field}, at ${at}.`;
  }
  if (act.kind === 'scroll') {
    return `Scrolled ${act.label === '' ? 'the page' : act.label}, at ${at}.`;
  }
  if (act.kind === 'enter') {
    return `Pressed Enter in ${field}, at ${at}.`;
  }
  return `Pressed ${act.label === '' ? NO_BUTTON_NAME : act.label}, at ${at}.`;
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
    if (lend.askEnd !== null) {
      return ASK_END_LINES[lend.askEnd];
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
