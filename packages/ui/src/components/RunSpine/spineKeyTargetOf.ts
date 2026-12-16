type KeyTargetParams = {
  readonly key: string;
  readonly index: number;
  readonly count: number;
};

export const spineKeyTargetOf = ({ key, index, count }: KeyTargetParams): number | null => {
  if (count === 0) {
    return null;
  }
  switch (key) {
    case 'ArrowDown':
      return Math.min(index + 1, count - 1);
    case 'ArrowUp':
      return Math.max(index - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
};
