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
  const head = letters.slice(0, HEAD).join('').trimEnd();
  const tail = letters.slice(-TAIL).join('').trimStart();
  return `${head}…${tail}`;
};
