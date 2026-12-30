import { isShortcutQueryMatch } from './shortcutQuery';
import type { ShortcutDomain } from './shortcutDomains';

export const HOLD_TO_TALK_ROW = {
  label: 'Hold to talk',
  keys: 'fn',
  hint: 'If macOS opens the emoji picker when you release fn:',
  hintPath: 'System Settings › Keyboard › Press globe key to › Do nothing',
} as const;

type Params = {
  readonly domain: ShortcutDomain;
  readonly query: string;
  readonly hasFnKey: boolean;
};

export const isHoldToTalkRowShown = ({ domain, query, hasFnKey }: Params): boolean => {
  if (!hasFnKey || domain !== 'everywhere') {
    return false;
  }
  if (query.trim() === '') {
    return true;
  }
  return isShortcutQueryMatch({
    haystack: `${HOLD_TO_TALK_ROW.label} ${HOLD_TO_TALK_ROW.keys}`,
    query,
  });
};
