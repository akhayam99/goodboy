type Params = {
  readonly text: string;
  readonly maxChars: number;
};

const HIGH_SURROGATE_START = 0xd800;
const HIGH_SURROGATE_END = 0xdbff;

export const splitText = ({ text, maxChars }: Params): ReadonlyArray<string> => {
  const parts: string[] = [];
  let start = 0;
  while (start < text.length) {
    const wanted = Math.min(text.length, start + maxChars);
    const last = text.charCodeAt(wanted - 1);
    const isPairCut =
      wanted < text.length && last >= HIGH_SURROGATE_START && last <= HIGH_SURROGATE_END;
    const end = isPairCut ? wanted - 1 : wanted;
    parts.push(text.slice(start, end));
    start = end;
  }
  return parts;
};
