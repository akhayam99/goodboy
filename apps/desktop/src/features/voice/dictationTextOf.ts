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

const spokenKeyOf = ({ text }: Params): string => text.toLowerCase().replace(/[.,?!]+$/u, '');

const ruleAt = ({ keys, at }: MatchParams): Rule | null =>
  RULES.find((rule) => rule.words.every((word, offset) => keys[at + offset] === word)) ?? null;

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
    if (rule !== null) {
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
