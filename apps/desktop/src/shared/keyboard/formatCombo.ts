import { currentPlatform } from '../platform';
import { codeGlyph } from './codeGlyph';
import { KEY_LABEL } from './keyLabel';
import { PUNCTUATION } from './punctuation';

const MAC_GLYPH: Record<string, string> = {
  ...PUNCTUATION,
  cmd: '⌘',
  shift: '⇧',
  alt: '⌥',
  ctrl: '⌃',
  Backspace: '⌫',
  Escape: '⎋',
  Enter: '↵',
  Space: '␣',
  ArrowDown: '↓',
  ArrowUp: '↑',
  ArrowLeft: '←',
  ArrowRight: '→',
};

const SHIFTED_GLYPH: Record<string, string> = {
  'shift+Slash': '?',
};

type Params = {
  readonly combo: string;
};

export const comboKeysOf = ({ combo }: Params): ReadonlyArray<string> => {
  const isMac = currentPlatform() === 'darwin';
  return combo
    .split('+')
    .map((part, index, parts) =>
      index === parts.length - 1
        ? codeGlyph({ code: part, glyphs: KEY_LABEL })
        : ((isMac ? MAC_GLYPH : KEY_LABEL)[part] ?? part),
    );
};

export const formatCombo = ({ combo }: Params): string => {
  const shifted = SHIFTED_GLYPH[combo];
  if (shifted !== undefined) {
    return shifted;
  }
  const isMac = currentPlatform() === 'darwin';
  const glyphs = isMac ? MAC_GLYPH : KEY_LABEL;
  return combo
    .split('+')
    .map((part, index, parts) =>
      index === parts.length - 1 ? codeGlyph({ code: part, glyphs }) : (glyphs[part] ?? part),
    )
    .join(isMac ? '' : '+');
};
