type Params = {
  readonly repo: string;
};

export const shortRepoOf = ({ repo }: Params): string => {
  const last = repo.split('/').at(-1) ?? '';
  return last.length > 0 ? last : repo;
};
