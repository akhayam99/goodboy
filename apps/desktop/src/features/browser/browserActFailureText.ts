import { toCommandError } from '../../shared/lib/invokeCommand';
import { browserFailureText } from './browserFailureText';

type Params = {
  readonly error: unknown;
};

const WORDS: ReadonlyMap<string, string> = new Map([
  ['ask_gone', 'That question is already gone. Nothing was pressed.'],
  ['ask-gone', 'That question is already gone. Nothing was pressed.'],
  ['act_unsupported', "This tab can't be used to click and type."],
  ['act-unsupported', "This tab can't be used to click and type."],
  ['lend_unavailable', "Lending a tab isn't available here."],
  ['lend-unavailable', "Lending a tab isn't available here."],
]);

const KNOWN: ReadonlySet<string> = new Set([
  'tab-gone',
  'tab-closed',
  'window-gone',
  'other-window',
  'other-session',
]);

const FALLBACK = "Couldn't do that. Try again.";

export const browserActFailureText = ({ error }: Params): string => {
  const code = toCommandError(error).message;
  const own = WORDS.get(code);
  if (own !== undefined) {
    return own;
  }
  return KNOWN.has(code) ? browserFailureText({ error }) : FALLBACK;
};
