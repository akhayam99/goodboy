export type RangeCommitRead = Readonly<{
  sha: string;
  subject: string;
  author: string;
}>;

export type DroppedCommitsParams = Readonly<{
  checkedAuthor: string | null;
  lost: ReadonlyArray<RangeCommitRead> | null;
  added: ReadonlyArray<RangeCommitRead> | null;
  unseen: ReadonlyArray<RangeCommitRead> | null;
}>;

export type DroppedCommits =
  | Readonly<{ kind: 'free' }>
  | Readonly<{ kind: 'refuse' }>
  | Readonly<{ kind: 'ask'; unseenCommits: number | null }>;

type KeyParams = {
  readonly commit: RangeCommitRead;
};

const commitKeyOf = ({ commit }: KeyParams): string =>
  `${commit.author.toLowerCase()}\n${commit.subject}`;

export const droppedCommitsOf = ({
  checkedAuthor,
  lost,
  added,
  unseen,
}: DroppedCommitsParams): DroppedCommits => {
  if (checkedAuthor === null || lost === null || added === null || unseen === null) {
    return { kind: 'ask', unseenCommits: null };
  }
  const mine = checkedAuthor.toLowerCase();
  const carried = new Set(added.map((commit) => commitKeyOf({ commit })));
  const dropped = lost.filter((commit) => !carried.has(commitKeyOf({ commit })));
  if (dropped.some((commit) => commit.author.toLowerCase() !== mine)) {
    return { kind: 'refuse' };
  }
  const unseenShas = new Set(unseen.map((commit) => commit.sha));
  const unseenDropped = dropped.filter((commit) => unseenShas.has(commit.sha));
  if (unseenDropped.length > 0) {
    return { kind: 'ask', unseenCommits: unseenDropped.length };
  }
  return { kind: 'free' };
};
