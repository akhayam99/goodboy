import { currentPlatform } from '../../shared/platform';
import { shortcutGlyphs } from '../../shared/keyboard/registry';

export const holdKeysOf = (): string =>
  currentPlatform() === 'darwin' ? 'fn' : shortcutGlyphs('voice.talk');
