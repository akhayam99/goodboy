import type { RepoStatusRow } from '../../../../features/workspace/hooks/useRepoStatus';

type Params = {
  readonly row: RepoStatusRow | undefined;
};

export const isRepoRowOpen = ({ row }: Params): boolean => {
  if (row === undefined || row.rank === null) {
    return false;
  }
  const { isPullable, isPulling, isRefused, hasTerminal } = row.facts;
  return isPullable || isPulling || isRefused || hasTerminal;
};
