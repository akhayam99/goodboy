type Params = {
  readonly at: string | undefined;
};

export const dayKeyOf = ({ at }: Params): string | null => {
  if (at === undefined) {
    return null;
  }
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};
