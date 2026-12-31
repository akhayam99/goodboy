type Params = {
  readonly text: string;
};

const LONGEST = 56;
const HEAD = 34;
const TAIL = 20;

export const cutInMiddleOf = ({ text }: Params): string => {
  const letters = [...text];
  if (letters.length <= LONGEST) {
    return text;
  }
  const head = letters.slice(0, HEAD + 1).join('');
  const tail = letters.slice(-TAIL - 1).join('');
  const lastSpace = head.lastIndexOf(' ');
  const firstSpace = tail.indexOf(' ');
  const shownHead = lastSpace > HEAD / 2 ? head.slice(0, lastSpace) : head.slice(0, -1);
  const shownTail =
    firstSpace !== -1 && firstSpace < TAIL / 2 ? tail.slice(firstSpace + 1) : tail.slice(1);
  return `${shownHead.trimEnd()}…${shownTail.trimStart()}`;
};
