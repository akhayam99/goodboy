type Params = {
  readonly listId: string;
  readonly key: string;
};

export const linkOptionIdOf = ({ listId, key }: Params): string => `${listId}-${key}`;
