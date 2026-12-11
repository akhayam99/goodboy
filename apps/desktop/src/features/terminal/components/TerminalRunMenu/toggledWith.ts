type Params = {
  readonly toggled: ReadonlySet<string>;
  readonly id: string;
};

export const toggledWith = ({ toggled, id }: Params): ReadonlySet<string> => {
  const next = new Set(toggled);
  if (!next.delete(id)) {
    next.add(id);
  }
  return next;
};
