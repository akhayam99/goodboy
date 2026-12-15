type Params = {
  readonly slug: string | null;
  readonly name: string | null;
};

export const repoNameOf = ({ slug, name }: Params): string => {
  const last = slug?.split('/').at(-1) ?? '';
  if (last.length > 0) {
    return last;
  }
  return name ?? 'repo';
};
