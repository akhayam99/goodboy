import { revealInvisible } from './revealInvisible';

const OPEN = '<!--';
const CLOSE = '-->';
const DEFINITION = /^ {0,3}\[[^\]]{1,200}\]:/;

type Params = {
  readonly text: string;
};

const htmlCommentsOf = ({ text }: Params): ReadonlyArray<string> => {
  const found: Array<string> = [];
  let from = text.indexOf(OPEN);
  while (from !== -1) {
    const close = text.indexOf(CLOSE, from + OPEN.length);
    const end = close === -1 ? text.length : close;
    found.push(text.slice(from + OPEN.length, end).trim());
    from = close === -1 ? -1 : text.indexOf(OPEN, close + CLOSE.length);
  }
  return found.filter((comment) => comment !== '');
};

export const hiddenTextOf = ({ text }: Params): ReadonlyArray<string> => {
  const lines = text.split('\n');
  return [
    ...htmlCommentsOf({ text }),
    ...lines.filter((line) => DEFINITION.test(line)).map((line) => line.trim()),
    ...lines.filter((line) => revealInvisible({ text: line }) !== line).map((line) => line.trim()),
  ].map((part) => revealInvisible({ text: part }));
};
