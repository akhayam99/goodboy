type Params = {
  readonly items: ReadonlyArray<string>;
};

const MOST_NAMED = 2;

export const namedListOf = ({ items }: Params): string => {
  const named =
    items.length > MOST_NAMED
      ? [...items.slice(0, MOST_NAMED), `${items.length - MOST_NAMED} more`]
      : items;
  return named.length < 2
    ? (named[0] ?? '')
    : `${named.slice(0, -1).join(', ')} and ${named.at(-1)}`;
};
