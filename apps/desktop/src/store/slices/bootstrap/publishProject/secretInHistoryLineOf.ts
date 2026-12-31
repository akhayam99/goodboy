type Params = {
  readonly names: ReadonlyArray<string>;
};

export const secretInHistoryLineOf = ({ names }: Params): string | null => {
  const [first] = names;
  if (first === undefined) {
    return null;
  }
  return names.length === 1
    ? `${first} is in an earlier commit and would go online.`
    : `${first} and ${names.length - 1} more are in earlier commits and would go online.`;
};
