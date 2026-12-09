import { shortcutModifierGlyphs } from './shortcutModifierGlyphs';

const MODIFIER_WORDS: Readonly<Record<string, string>> = {
  cmd: 'cmd',
  command: 'cmd',
  shift: 'shift',
  opt: 'alt',
  option: 'alt',
  alt: 'alt',
  ctrl: 'ctrl',
  control: 'ctrl',
};

type TokenParams = {
  readonly token: string;
};

type MatchParams = {
  readonly haystack: string;
  readonly query: string;
};

const tokenGlyphsOf = ({ token }: TokenParams): string => {
  const modifier = MODIFIER_WORDS[token];
  return modifier === undefined ? token : shortcutModifierGlyphs({ modifiers: [modifier] });
};

export const isShortcutQueryMatch = ({ haystack, query }: MatchParams): boolean => {
  const tokens = query
    .toLowerCase()
    .split(/[\s+]+/)
    .filter((token) => token !== '')
    .map((token) => tokenGlyphsOf({ token }).toLowerCase());
  const text = haystack.toLowerCase();
  return tokens.every((token) => text.includes(token));
};
