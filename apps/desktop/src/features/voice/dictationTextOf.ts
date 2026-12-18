type Rule = {
  readonly words: ReadonlyArray<string>;
  readonly mark: string;
};

type Params = {
  readonly text: string;
};

type MatchParams = {
  readonly keys: ReadonlyArray<string>;
  readonly at: number;
};

type BoundaryParams = MatchParams & {
  readonly tokens: ReadonlyArray<string>;
};

const RULES: ReadonlyArray<Rule> = [
  { words: ['punto', 'interrogativo'], mark: '?' },
  { words: ['question', 'mark'], mark: '?' },
  { words: ['a', 'capo'], mark: '\n' },
  { words: ['new', 'line'], mark: '\n' },
  { words: ['punto'], mark: '.' },
  { words: ['virgola'], mark: ',' },
  { words: ['period'], mark: '.' },
  { words: ['comma'], mark: ',' },
];

const FILLERS: ReadonlySet<string> = new Set(['ehm', 'cioè', 'uhm', 'so']);

const CONTINUERS: ReadonlySet<string> = new Set([
  'poi',
  'e',
  'ed',
  'ma',
  'quindi',
  'grazie',
  'ok',
  'and',
  'then',
  'but',
  'also',
  'thanks',
  'ehm',
  'uhm',
  'cioè',
  'so',
]);

const TRAILING_MARK = /[.,?!]$/u;

const spokenKeyOf = ({ text }: Params): string => text.toLowerCase().replace(/[.,?!]+$/u, '');

const ruleAt = ({ keys, at }: MatchParams): Rule | null =>
  RULES.find((rule) => rule.words.every((word, offset) => keys[at + offset] === word)) ?? null;

const isCapitalized = ({ text }: Params): boolean => {
  const first = text.charAt(0);
  return first !== first.toLowerCase() && first === first.toUpperCase();
};

const isBoundaryAfter = ({ keys, tokens, at }: BoundaryParams): boolean => {
  if (at >= tokens.length) {
    return true;
  }
  if (TRAILING_MARK.test(tokens[at - 1] ?? '')) {
    return true;
  }
  if (CONTINUERS.has(keys[at] ?? '') || isCapitalized({ text: tokens[at] ?? '' })) {
    return true;
  }
  const next = ruleAt({ keys, at });
  return next !== null && isBoundaryAfter({ keys, tokens, at: at + next.words.length });
};

export const dictationTextOf = ({ text }: Params): string => {
  const tokens = text.split(/\s+/u).filter((token) => token !== '');
  const keys = tokens.map((token) => spokenKeyOf({ text: token }));
  let start = 0;
  while (start < keys.length && FILLERS.has(keys[start] ?? '')) {
    start += 1;
  }
  let out = '';
  let at = start;
  while (at < tokens.length) {
    const rule = ruleAt({ keys, at });
    if (
      rule !== null &&
      out !== '' &&
      isBoundaryAfter({ keys, tokens, at: at + rule.words.length })
    ) {
      out += rule.mark;
      at += rule.words.length;
      continue;
    }
    const word = tokens[at] ?? '';
    out += out === '' || out.endsWith('\n') ? word : ` ${word}`;
    at += 1;
  }
  return out;
};
