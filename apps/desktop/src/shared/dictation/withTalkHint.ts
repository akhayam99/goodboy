import { currentPlatform } from '../platform';
import { shortcutKeysOf } from '../keyboard/shortcutKeysOf';

type Params = {
  readonly text: string;
};

const TRAILING = /[.…]+$/;

export const withTalkHint = ({ text }: Params): string => {
  const keys =
    currentPlatform() === 'darwin' ? 'fn' : shortcutKeysOf({ id: 'voice.talk' }).join(' ');
  return `${text.replace(TRAILING, '')}, or hold ${keys} and speak`;
};
