type RepairParams = {
  readonly value: string;
};

const CLOSERS: ReadonlySet<string> = new Set(['}', ']']);

export const repairedJsonOf = ({ value }: RepairParams): string => {
  let result = '';
  let isInString = false;
  let isEscaped = false;
  for (let index = 0; index < value.length; index += 1) {
    const char = value.charAt(index);
    if (isInString) {
      result += char;
      if (isEscaped) {
        isEscaped = false;
        continue;
      }
      if (char === '\\') {
        isEscaped = true;
        continue;
      }
      if (char === '"') {
        isInString = false;
      }
      continue;
    }
    if (char === '"') {
      isInString = true;
      result += char;
      continue;
    }
    if (
      char === ',' &&
      CLOSERS.has(
        value
          .slice(index + 1)
          .trimStart()
          .charAt(0),
      )
    ) {
      continue;
    }
    result += char;
  }
  return result;
};
