type Params = {
  readonly item: string;
  readonly leftOut: ReadonlyArray<string>;
};

export const isItemLeftOut = ({ item, leftOut }: Params): boolean => {
  const [first = ''] = item.split('\n');
  return first.trim() !== '' && leftOut.some((line) => line.includes(first.trim()));
};
