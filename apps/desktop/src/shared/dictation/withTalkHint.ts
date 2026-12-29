import { shortcutKeysOf } from '../keyboard/shortcutKeysOf';
import { isOffered } from '../platform/isOffered';

type Params = {
  readonly text: string;
};

const TRAILING = /[.…]+$/;

export const withTalkHint = ({ text }: Params): string => {
  if (!isOffered({ thing: 'talking' })) {
    return text;
  }
  const keys = isOffered({ thing: 'fnKey' })
    ? 'fn'
    : shortcutKeysOf({ id: 'voice.talk' }).join(' ');
  return `${text.replace(TRAILING, '')}, or hold ${keys} and speak`;
};
