type Params = {
  readonly id: string;
};

const PREFIX = 'fold:';

export const foldIndexOf = ({ id }: Params): number | null => {
  if (!id.startsWith(PREFIX)) {
    return null;
  }
  const index = Number(id.slice(PREFIX.length));
  return Number.isInteger(index) ? index : null;
};
