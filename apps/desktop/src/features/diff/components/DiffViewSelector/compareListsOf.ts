import type { BranchCommit, DiffView } from '@goodboy/types';
import { formatAdaptiveAge } from '../../../../shared/utils/time/formatAdaptiveAge';
import type { ExploreGroup } from '../../FilesMode/exploreGroupsOf';

type Params = {
  readonly view: DiffView;
  readonly commits: ReadonlyArray<BranchCommit>;
  readonly query: string;
  readonly branches: ReadonlyArray<ExploreGroup>;
  readonly now: number;
  readonly onView: (view: DiffView) => void;
};

export type CompareRow = {
  readonly id: string;
  readonly label: string;
  readonly hint: string | null;
  readonly isCurrent: boolean;
  readonly onPick: () => void;
};

export type CompareList = {
  readonly id: string;
  readonly label: string;
  readonly rows: ReadonlyArray<CompareRow>;
};

const LIST_CAP = 100;

export const compareListsOf = ({
  view,
  commits,
  query,
  branches,
  now,
  onView,
}: Params): ReadonlyArray<CompareList> => {
  const needle = query.trim().toLowerCase();
  const lists: ReadonlyArray<CompareList> = [
    ...(needle === ''
      ? branches.map(({ id, label, rows }) => ({
          id: `branch:${id}`,
          label: `Branch in ${label}`,
          rows: rows.map((row) => ({ ...row, hint: null, onPick: row.onSelect })),
        }))
      : []),
    {
      id: 'commits',
      label: commits.length < LIST_CAP ? 'One commit' : `One commit, the latest ${LIST_CAP}`,
      rows: commits
        .filter(({ shortSha, subject }) =>
          [shortSha, subject].some((text) => text.toLowerCase().includes(needle)),
        )
        .map(({ sha, subject, timestamp }) => ({
          id: sha,
          label: subject,
          hint: formatAdaptiveAge({ at: timestamp * 1000, now }),
          isCurrent: view.kind === 'commit' && view.sha === sha,
          onPick: () => onView({ kind: 'commit', sha }),
        })),
    },
  ];
  return lists.filter(({ rows }) => rows.length > 0);
};
