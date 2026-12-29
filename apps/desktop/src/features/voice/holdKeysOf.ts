import { isOffered } from '../../shared/platform/isOffered';
import { shortcutGlyphs } from '../../shared/keyboard/registry';

export const holdKeysOf = (): string =>
  isOffered({ thing: 'fnKey' }) ? 'fn' : shortcutGlyphs('voice.talk');
