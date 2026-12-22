import type { PullRequestRef } from '../../commands/resolvedArgs';

type Params = {
  readonly id: string;
};

export const pullRequestRefOfId = ({ id }: Params): PullRequestRef | null => {
  const at = id.lastIndexOf('#');
  const number = Number(id.slice(at + 1));
  if (at < 1 || !Number.isInteger(number) || number < 1) {
    return null;
  }
  return { repo: id.slice(0, at), number };
};
