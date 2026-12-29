type Params = {
  readonly text: string;
};

type Line = {
  readonly kind: 'blank' | 'quote' | 'item' | 'plain';
  readonly text: string;
};

type LineParams = {
  readonly line: string;
};

type JoinParams = {
  readonly line: Line;
  readonly next: Line | undefined;
};

const LONG_QUOTE = '&gt;&gt;&gt;';
const QUOTE_PATTERN = /^&gt; ?/;
const BULLET_PATTERN = /^([ \t]*)[•◦▪▫‣⁃][ \t]+/;
const ITEM_PATTERN = /^[ \t]*(?:[-+]|\d+\.)[ \t]/;
const HEADING_PATTERN = /^(?=#{1,6}\s)/;
const INDENT_PATTERN = /^[ \t]/;
const HARD_BREAK = '  ';

const markdownLineOf = ({ line }: LineParams): Line => {
  if (line.trim() === '') {
    return { kind: 'blank', text: '' };
  }
  if (QUOTE_PATTERN.test(line)) {
    return { kind: 'quote', text: line.replace(QUOTE_PATTERN, '> ') };
  }
  if (BULLET_PATTERN.test(line)) {
    return { kind: 'item', text: line.replace(BULLET_PATTERN, '$1- ') };
  }
  if (ITEM_PATTERN.test(line)) {
    return { kind: 'item', text: line };
  }
  return { kind: 'plain', text: line.replace(HEADING_PATTERN, '\\') };
};

const withLineEnd = ({ line, next }: JoinParams): string => {
  const canContinue = line.kind === 'item' || line.kind === 'plain';
  if (!canContinue || next?.kind !== 'plain') {
    return line.text;
  }
  if (line.kind === 'item' && !INDENT_PATTERN.test(next.text)) {
    return `${line.text}\n`;
  }
  return `${line.text.trimEnd()}${HARD_BREAK}`;
};

export const slackMarkdownLinesOf = ({ text }: Params): string => {
  const raws = text.split('\n');
  const longQuoteAt = raws.findIndex((line) => line.startsWith(LONG_QUOTE));
  const lines = raws.map((line, index): Line => {
    if (longQuoteAt < 0 || index < longQuoteAt) {
      return markdownLineOf({ line });
    }
    const words = index === longQuoteAt ? line.slice(LONG_QUOTE.length).trimStart() : line;
    return { kind: 'quote', text: `> ${words}`.trimEnd() };
  });
  return lines.map((line, index) => withLineEnd({ line, next: lines[index + 1] })).join('\n');
};
