type Rule = {
  readonly words: ReadonlyArray<string>;
  readonly mark: string;
};

type Params = {
  readonly text: string;
  readonly hasTextBefore?: boolean;
};

type TextParams = Pick<Params, 'text'>;

export type Dictated = {
  readonly text: string;
  readonly isEndSaid: boolean;
};

type MatchParams = {
  readonly keys: ReadonlyArray<string>;
  readonly at: number;
};

type BoundaryParams = MatchParams & {
  readonly tokens: ReadonlyArray<string>;
};

type MarkParams = BoundaryParams & {
  readonly isFirst: boolean;
};

const RULES: ReadonlyArray<Rule> = [
  { words: ['punto', 'interrogativo'], mark: '?' },
  { words: ['question', 'mark'], mark: '?' },
  { words: ['punto', 'e', 'virgola'], mark: ';' },
  { words: ['punto', 'e', 'a', 'capo'], mark: '.\n' },
  { words: ['a', 'capo'], mark: '\n' },
  { words: ['new', 'line'], mark: '\n' },
  { words: ['punto'], mark: '.' },
  { words: ['virgola'], mark: ',' },
  { words: ['period'], mark: '.' },
  { words: ['comma'], mark: ',' },
];

const FILLERS: ReadonlySet<string> = new Set(['ehm', 'cioè', 'uhm', 'so']);

const WORDS_AFTER_SO: ReadonlySet<string> = new Set([
  'far',
  'many',
  'much',
  'long',
  'few',
  'little',
  'that',
  'good',
  'sorry',
  'close',
]);

const WORDS_BEFORE_A_WORD: ReadonlySet<string> = new Set([
  'il',
  'lo',
  'la',
  'un',
  'una',
  'al',
  'alla',
  'del',
  'della',
  'dal',
  'dalla',
  'nel',
  'sul',
  'di',
  'che',
  'ogni',
  'questo',
  'questa',
  'quel',
  'quella',
  'buon',
  'primo',
  'ultimo',
  'secondo',
  'terzo',
  'stesso',
  'the',
  'a',
  'an',
  'this',
  'that',
  'each',
  'every',
  'another',
  'no',
  'my',
  'our',
  'your',
  'its',
  'first',
  'last',
  'trial',
  'grace',
  'billing',
]);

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

const spokenKeyOf = ({ text }: TextParams): string => text.toLowerCase().replace(/[.,?!]+$/u, '');

const ruleAt = ({ keys, at }: MatchParams): Rule | null =>
  RULES.find((rule) => rule.words.every((word, offset) => keys[at + offset] === word)) ?? null;

const isCapitalized = ({ text }: TextParams): boolean => {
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

const markAt = ({ keys, tokens, at, isFirst }: MarkParams): Rule | null => {
  const rule = ruleAt({ keys, at });
  if (rule === null || isFirst) {
    return null;
  }
  const isNoun =
    WORDS_BEFORE_A_WORD.has(keys[at - 1] ?? '') && !TRAILING_MARK.test(tokens[at - 1] ?? '');
  return !isNoun && isBoundaryAfter({ keys, tokens, at: at + rule.words.length }) ? rule : null;
};

const fillersIn = ({ keys }: Pick<MatchParams, 'keys'>): number => {
  let count = 0;
  while (FILLERS.has(keys[count] ?? '')) {
    if (keys[count] === 'so' && WORDS_AFTER_SO.has(keys[count + 1] ?? '')) {
      return count;
    }
    count += 1;
  }
  return count === keys.length ? 0 : count;
};

const withCapital = ({ text }: TextParams): string =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export const dictationTextOf = ({ text, hasTextBefore = false }: Params): Dictated => {
  const tokens = text.split(/\s+/u).filter((token) => token !== '');
  const keys = tokens.map((token) => spokenKeyOf({ text: token }));
  const start = fillersIn({ keys });
  let out = '';
  let isEndSaid = false;
  let at = start;
  while (at < tokens.length) {
    const isFirst = out === '' && !(hasTextBefore && start === 0);
    const rule = markAt({ keys, tokens, at, isFirst });
    isEndSaid = rule !== null;
    if (rule !== null) {
      const written = rule.mark === '\n' ? out : out.replace(/[.,?!;]+$/u, '');
      out = `${written}${rule.mark}`;
      at += rule.words.length;
      continue;
    }
    const word = tokens[at] ?? '';
    out += out === '' || out.endsWith('\n') ? word : ` ${word}`;
    at += 1;
  }
  const isOpened = start > 0 && isCapitalized({ text: tokens[0] ?? '' });
  return { text: isOpened ? withCapital({ text: out }) : out, isEndSaid };
};
