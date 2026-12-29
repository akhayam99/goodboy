type Params = {
  readonly users: ReadonlyArray<string>;
  readonly count: number;
  readonly isMine: boolean;
  readonly selfUserId: string | null;
  readonly userNames: ReadonlyMap<string, string>;
};

const NAMED = 8;

export const reactionTextOf = ({ users, count, isMine, selfUserId, userNames }: Params): string => {
  const others = users
    .filter((userId) => userId !== selfUserId)
    .flatMap((userId) => userNames.get(userId) ?? []);
  const named = [...(isMine ? ['You'] : []), ...others].slice(0, NAMED);
  const unnamed = count - named.length;
  if (named.length === 0) {
    return count === 1 ? '1 person' : `${count} people`;
  }
  const names = unnamed > 0 ? [...named, `${unnamed} more`] : named;
  const last = names.at(-1) ?? '';
  return names.length === 1 ? last : `${names.slice(0, -1).join(', ')} and ${last}`;
};
