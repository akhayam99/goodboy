import { formatInteger } from '../../shared/utils/formatInteger';
import { joinFacts } from '../../shared/utils/joinFacts';
import { fullHostOf } from './fullHostOf';
import type { BrowserWorker } from './types';
import type {
  BrowserAskCause,
  BrowserAskEnd,
  BrowserAskKind,
  BrowserLend,
  BrowserLendAsk,
  BrowserLendLastAct,
} from '../../store/slices/browser-lend/types';

type OriginParams = {
  readonly origin: string;
};

type LendParams = {
  readonly lend: BrowserLend;
};

type LineParams = LendParams & {
  readonly worker: BrowserWorker | null;
};

type AskParams = {
  readonly ask: BrowserLendAsk;
};

type AskedParams = LendParams & AskParams;

type AskKindParams = {
  readonly kind: BrowserAskKind;
};

type CauseParams = {
  readonly because: BrowserAskCause;
};

type CountParams = {
  readonly count: number;
};

type ActParams = {
  readonly act: BrowserLendLastAct;
};

type AskVerbs = {
  readonly allow: string;
  readonly deny: string;
};

export const TAKE_BACK = 'Take back';
export const LENT_MARK = 'lent to the Lead';
export const OPEN_TAB = 'Open the tab';
export const SHOW_TAB = 'Show the tab';
export const PAUSED_LINE = "Paused: the tab isn't on screen";
export const MAX_ASK_FIELDS = 8;
const UNNAMED_WORKER = 'The Scout';
const YOUR_SIGN_IN = 'Your turn: sign in or open another page';
const NO_BUTTON_NAME = 'a button with no name';
const NO_FIELD_NAME = 'a field with no name';

export const originTextOf = ({ origin }: OriginParams): string => fullHostOf({ url: origin });

const ASK_VERBS: Readonly<Record<BrowserAskKind, AskVerbs>> = {
  click: { allow: 'Let it press', deny: "Don't press" },
  enter: { allow: 'Let it press', deny: "Don't press" },
  type: { allow: 'Let it write', deny: "Don't write" },
  choose: { allow: 'Let it pick', deny: "Don't pick" },
  attach: { allow: 'Let it attach', deny: "Don't attach" },
};

export const askVerbsOf = ({ kind }: AskKindParams): AskVerbs => ASK_VERBS[kind];

const ASK_END_LINES: Readonly<Record<BrowserAskEnd, string>> = {
  pageMoved: 'The page moved on. Nothing was pressed.',
  pageChanged: 'The page changed, so the Scout stopped. Look at it before you ask again.',
  controlGone: 'The control is gone. Nothing was pressed.',
  covered: 'Something covers the control. Nothing was pressed.',
  pageSlow: 'The page was slow. Look at it before you ask again.',
  failed: "It didn't go through. Nothing was pressed.",
};

const nameTextOf = ({ ask }: AskParams): string => {
  if (ask.label === '') {
    return ask.kind === 'click' ? NO_BUTTON_NAME : NO_FIELD_NAME;
  }
  const named = `"${ask.label}"`;
  return ask.also === null ? named : `${named} (named "${ask.also}")`;
};

const leadsToOf = ({ ask }: AskParams): string => {
  if (ask.to === null) {
    return '';
  }
  const isLink = ask.kind === 'click' && ask.fields.length === 0 && ask.moreFields === 0;
  return isLink ? ` and open "${ask.to}"` : ` and send to "${ask.to}"`;
};

const writingTextOf = ({ ask }: AskParams): string => {
  const target = nameTextOf({ ask });
  if (ask.text === null) {
    return `write in ${target}`;
  }
  if (ask.text.trim() === '') {
    return `empty ${target}`;
  }
  const count = [...ask.text].length;
  const amount = `${formatInteger(count)} ${count === 1 ? 'character' : 'characters'}`;
  return ask.isReplacing
    ? `replace all that is in ${target} with ${amount}`
    : `write ${amount} in ${target}`;
};

const attachingTextOf = ({ ask }: AskParams): string => {
  const count = (ask.text ?? '').split('\n').length;
  const files = count === 1 ? 'a file' : `${formatInteger(count)} files`;
  return `attach ${files} to ${nameTextOf({ ask })}`;
};

const askQuestionOf = ({ lend, ask }: AskedParams): string => {
  const target = nameTextOf({ ask });
  if (ask.kind === 'attach') {
    return `let the Scout ${attachingTextOf({ ask })} on ${originTextOf({ origin: lend.origin })}?`;
  }
  if (ask.kind === 'click') {
    return `let the Scout press ${target}${leadsToOf({ ask })}?`;
  }
  if (ask.kind === 'enter') {
    return `let the Scout press Enter in ${target}${leadsToOf({ ask })}?`;
  }
  if (ask.kind === 'choose') {
    return `let the Scout pick "${ask.text ?? ''}" in ${target}?`;
  }
  return `let the Scout ${writingTextOf({ ask })}?`;
};

export const lendWaitingTextOf = ({ lend }: LendParams): string => {
  const { ask } = lend;
  const host = originTextOf({ origin: lend.origin });
  if (ask === null) {
    return `The Scout waits for you to sign in to ${host}`;
  }
  const target = nameTextOf({ ask });
  if (ask.kind === 'click') {
    return `The Scout asks to press ${target} on ${host}`;
  }
  if (ask.kind === 'enter') {
    return `The Scout asks to press Enter in ${target} on ${host}`;
  }
  if (ask.kind === 'choose') {
    return `The Scout asks to pick an option in ${target} on ${host}`;
  }
  if (ask.kind === 'attach') {
    return `The Scout asks to ${attachingTextOf({ ask })} on ${host}`;
  }
  return `The Scout asks to ${writingTextOf({ ask })} on ${host}`;
};

export const askCauseTextOf = ({ because }: CauseParams): string => {
  if (because.kind === 'unread') {
    return "Part of this page can't be read.";
  }
  if (because.kind === 'address') {
    return `It leads to "${because.quote}".`;
  }
  return `This page mentions ${because.kind}: "${because.quote}".`;
};

export const moreFieldsTextOf = ({ count }: CountParams): string =>
  `and ${count} more ${count === 1 ? 'field' : 'fields'}`;

export const actTextOf = ({ act }: ActParams): string => {
  const field = act.label === '' ? NO_FIELD_NAME : act.label;
  if (act.kind === 'type' && (act.text ?? '').trim() === '') {
    return `Emptied ${field}`;
  }
  if (act.kind === 'type') {
    return `Typed "${act.text ?? ''}" in ${field}`;
  }
  if (act.kind === 'choose') {
    return `Picked ${act.text ?? ''} in ${field}`;
  }
  if (act.kind === 'scroll') {
    return `Scrolled ${act.label === '' ? 'the page' : act.label}`;
  }
  if (act.kind === 'enter') {
    return `Pressed Enter in ${field}`;
  }
  if (act.kind === 'attach') {
    return `Attached to ${field}`;
  }
  return `Pressed ${act.label === '' ? NO_BUTTON_NAME : act.label}`;
};

const isOnItsSite = ({ lend }: LendParams): boolean =>
  lend.ask === null && !lend.isAtSignIn && !lend.isAway;

const placeTextOf = ({ lend }: LendParams): string | null => {
  if (lend.place === null) {
    return null;
  }
  const place = originTextOf({ origin: lend.place });
  return `${place}, not ${originTextOf({ origin: lend.origin })}`;
};

export const lendPlaceTextOf = ({ lend }: LendParams): string =>
  lend.isAway
    ? 'The tab is on another site'
    : `Working on ${originTextOf({ origin: lend.origin })}`;

const awayTextOf = ({ lend, worker }: LineParams): string => {
  const place = placeTextOf({ lend });
  if (worker?.step === 'starting' && lend.isInsecure) {
    return "Your turn: this page isn't secure. Answer in the chat.";
  }
  if (worker?.step === 'starting') {
    return place === null
      ? `${worker.label ?? UNNAMED_WORKER} starts when the page is ready`
      : `Your turn: this opened ${place}. Answer in the chat.`;
  }
  return place === null
    ? `Waiting: this tab left ${originTextOf({ origin: lend.origin })}`
    : `Waiting: this tab is on ${place}`;
};

export const turnTextOf = ({ lend, worker }: LineParams): string => {
  const who = worker?.label ?? UNNAMED_WORKER;
  const isStarting = worker?.step === 'starting';
  if (lend.ask !== null) {
    return `Your turn: ${askQuestionOf({ lend, ask: lend.ask })}`;
  }
  if (lend.isAtSignIn) {
    return isStarting ? `${YOUR_SIGN_IN}. ${who} starts by itself.` : YOUR_SIGN_IN;
  }
  if (lend.isAway) {
    return awayTextOf({ lend, worker });
  }
  if (isStarting) {
    return `${who} starts when the page is ready`;
  }
  return worker?.step === 'working' ? `${who} is working` : `${who} has this tab`;
};

const noteTextOf = ({ lend }: LendParams): string | null => {
  if (!isOnItsSite({ lend })) {
    return null;
  }
  if (lend.askEnd !== null) {
    return ASK_END_LINES[lend.askEnd];
  }
  return lend.lastAct === null ? null : actTextOf({ act: lend.lastAct });
};

export const lendLineOf = ({ lend, worker }: LineParams): string =>
  joinFacts({ facts: [turnTextOf({ lend, worker }), noteTextOf({ lend })] });
