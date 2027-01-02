type Params = {
  readonly text: string;
  readonly max: number;
};

const LONGEST_WORD = 400;
const BLANK = /\s/;

export const cutAtWord = ({ text, max }: Params): string => {
  if (text.length <= max) {
    return text;
  }
  const head = text.slice(0, max);
  if (BLANK.test(text.charAt(max)) || BLANK.test(head.charAt(max - 1))) {
    return head;
  }
  let start = max;
  while (start > 0 && max - start <= LONGEST_WORD && !BLANK.test(head.charAt(start - 1))) {
    start -= 1;
  }
  return start === 0 || max - start > LONGEST_WORD ? head : head.slice(0, start);
};
