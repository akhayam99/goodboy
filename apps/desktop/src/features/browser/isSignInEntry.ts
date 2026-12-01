import type { BrowserConsoleEntry } from './types';

type Params = {
  readonly entry: BrowserConsoleEntry;
};

type TextParams = {
  readonly text: string | null;
};

const SIGN_IN_STATUSES: ReadonlySet<number> = new Set([401, 403]);
const PAGE_REQUEST_TYPES: ReadonlySet<string> = new Set(['fetch', 'xhr', 'doc']);
const SIGN_IN_WORDS = /\b(?:unauthenticated|unauthorized|not signed in|not logged in)\b/i;

const hasSignInWords = ({ text }: TextParams): boolean => text !== null && SIGN_IN_WORDS.test(text);

const isSignInRequest = ({ entry }: Params): boolean => {
  if (entry.network !== null && !PAGE_REQUEST_TYPES.has(entry.network.type)) {
    return false;
  }
  if (entry.status !== null && SIGN_IN_STATUSES.has(entry.status)) {
    return true;
  }
  return hasSignInWords({ text: entry.network?.responseBody ?? null });
};

export const isSignInEntry = ({ entry }: Params): boolean => {
  if (entry.kind === 'network') {
    return isSignInRequest({ entry });
  }
  return entry.level === 'error' && hasSignInWords({ text: entry.text });
};
