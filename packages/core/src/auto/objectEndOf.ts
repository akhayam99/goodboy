type Params = {
  readonly text: string;
  readonly from: number;
};

export const objectEndOf = ({ text, from }: Params): number | null => {
  let depth = 0;
  let isInString = false;
  let isEscaped = false;
  for (let index = from; index < text.length; index += 1) {
    const char = text[index];
    if (isInString) {
      if (isEscaped) {
        isEscaped = false;
        continue;
      }
      if (char === '\\') {
        isEscaped = true;
        continue;
      }
      isInString = char !== '"';
      continue;
    }
    if (char === '"') {
      isInString = true;
      continue;
    }
    if (char === '{') {
      depth += 1;
      continue;
    }
    if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        return index + 1;
      }
    }
  }
  return null;
};
