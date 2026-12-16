type Params = {
  readonly first: string;
  readonly second: string;
};

export const numberOrderOf = ({ first, second }: Params): number => {
  const left = first.split('.').map(Number);
  const right = second.split('.').map(Number);
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const a = left[index];
    const b = right[index];
    if (a === undefined) {
      return -1;
    }
    if (b === undefined) {
      return 1;
    }
    if (a !== b) {
      return a - b;
    }
  }
  return 0;
};
