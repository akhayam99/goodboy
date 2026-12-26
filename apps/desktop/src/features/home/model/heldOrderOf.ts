type Params = {
  readonly held: ReadonlyArray<string>;
  readonly ids: ReadonlyArray<string>;
};

export const heldOrderOf = ({ held, ids }: Params): ReadonlyArray<string> => {
  const present = new Set(ids);
  const known = new Set(held);
  return [...held.filter((id) => present.has(id)), ...ids.filter((id) => !known.has(id))];
};
