type Params = {
  readonly texts: ReadonlyArray<string>;
};

export const uniqueTextsOf = ({ texts }: Params): ReadonlyArray<string> => {
  const taken = new Set<string>();
  return texts.map((text) => {
    let unique = text;
    for (let next = 2; taken.has(unique); next += 1) {
      unique = `${text} ${next}`;
    }
    taken.add(unique);
    return unique;
  });
};
