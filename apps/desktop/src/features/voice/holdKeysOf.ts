import { currentPlatform } from '../../shared/platform';
import { shortcutKeysOf } from '../../shared/keyboard/shortcutKeysOf';

export const holdKeysOf = (): string =>
  currentPlatform() === 'darwin' ? 'fn' : shortcutKeysOf({ id: 'voice.talk' }).join(' ');
