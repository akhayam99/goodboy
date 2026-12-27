type Params = {
  readonly text: string;
  readonly maxChars: number;
};

const CUT_BACK_CHARS = 4_096;
const SPACE = /\s/;

export const shortenText = ({ text, maxChars }: Params): string => {
  if (text.length <= maxChars) {
    return text;
  }
  let cut = maxChars;
  const floor = Math.max(0, maxChars - CUT_BACK_CHARS);
  while (cut > floor && !SPACE.test(text.charAt(cut))) {
    cut -= 1;
  }
  const end = cut === floor ? maxChars : cut;
  return `${text.slice(0, end)}\n[shortened: ${text.length - end} characters left out]`;
};
