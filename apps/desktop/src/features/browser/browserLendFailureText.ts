import { toCommandError } from '../../shared/lib/invokeCommand';
import { browserFailureText } from './browserFailureText';

type Params = {
  readonly error: unknown;
};

const WORDS: ReadonlyMap<string, string> = new Map([
  ['not-web-address', 'Only a web page can be lent.'],
  ['lend-unavailable', "Lending a tab isn't available here."],
  ['lend_unavailable', "Lending a tab isn't available here."],
  ['tab-not-live', 'This tab is asleep. Wake it first.'],
  ['tab-closed', 'This tab was put to sleep. Open it again.'],
]);

const KNOWN: ReadonlySet<string> = new Set([
  'tab-gone',
  'window-gone',
  'other-window',
  'other-session',
]);

const FALLBACK = "Couldn't lend this tab. Try again.";

export const browserLendFailureText = ({ error }: Params): string => {
  const code = toCommandError(error).message;
  const own = WORDS.get(code);
  if (own !== undefined) {
    return own;
  }
  return KNOWN.has(code) ? browserFailureText({ error }) : FALLBACK;
};
