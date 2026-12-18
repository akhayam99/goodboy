import { stripAnsi } from './stripAnsi';

type Params = {
  readonly text: string;
  readonly maxChars: number;
};

type Head = {
  readonly text: string;
  readonly isTruncated: boolean;
};

export const headReadOf = ({ text, maxChars }: Params): Head => {
  const clean = stripAnsi({ text })
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return clean.length > maxChars
    ? { text: clean.slice(0, maxChars), isTruncated: true }
    : { text: clean, isTruncated: false };
};
