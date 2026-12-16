type Params = {
  readonly slug: string | null;
  readonly name: string | null;
};

export const repoKeyOf = ({ slug, name }: Params): string => {
  const key = slug?.trim() ?? '';
  if (key.length > 0) {
    return key;
  }
  return name ?? 'repo';
};
