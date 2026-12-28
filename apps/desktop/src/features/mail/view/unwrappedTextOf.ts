type Params = { readonly text: string };

type LineParams = { readonly line: string };

type JoinParams = {
  readonly previous: string;
  readonly next: string;
  readonly width: number;
};

const MIN_LINE = 50;
const MAX_LINE = 100;
const SLACK = 10;
const OWN_LINE = /^(?:\s|[-*\u2022\u00B7\u2023>|#=_~+(<[]|\d{1,3}[.)]\s|https?:)/i;
const HAS_ADDRESS = /https?:[/]{2}/i;
const ENDS_SENTENCE = /[.!?:;]["')\u201D\u2019]?$/;
const STARTS_SENTENCE = /^["'(\u201C\u2018]?[\p{Lu}\p{N}]/u;
const HAS_NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]$/u;

const isOwnLine = ({ line }: LineParams): boolean => line === '' || OWN_LINE.test(line);

const isBrokenHere = ({ previous, next, width }: JoinParams): boolean => {
  if (previous.length < MIN_LINE || width > MAX_LINE || HAS_ADDRESS.test(previous)) {
    return false;
  }
  if (previous.startsWith('>') || HAS_NO_SPACES.test(previous) || isOwnLine({ line: next })) {
    return false;
  }
  if (ENDS_SENTENCE.test(previous) && STARTS_SENTENCE.test(next)) {
    return false;
  }
  const word = next.split(' ', 1)[0] ?? '';
  return previous.length + 1 + word.length + SLACK > width;
};

const unwrappedParagraphOf = ({ text }: Params): string => {
  const lines = text.split('\n').map((line) => line.trimEnd());
  const width = lines.reduce(
    (longest, line) => (HAS_ADDRESS.test(line) ? longest : Math.max(longest, line.length)),
    0,
  );
  return lines
    .map((line, index) => {
      const previous = lines[index - 1];
      if (previous === undefined) {
        return line;
      }
      return isBrokenHere({ previous, next: line, width }) ? ` ${line}` : `\n${line}`;
    })
    .join('');
};

export const unwrappedTextOf = ({ text }: Params): string =>
  text
    .replaceAll('\r\n', '\n')
    .split('\n\n')
    .map((paragraph) => unwrappedParagraphOf({ text: paragraph }))
    .join('\n\n');
