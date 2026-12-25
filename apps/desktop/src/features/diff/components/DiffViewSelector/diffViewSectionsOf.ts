import type { BranchCommit, DiffView, WorktreeStatus } from '@goodboy/types';
import type { ExploreGroup } from '../../FilesMode/exploreGroupsOf';
import { baseWordOf } from './baseWordOf';

type OptionRow = {
  readonly kind: 'option';
  readonly view: DiffView;
  readonly label: string;
  readonly commit?: BranchCommit;
};

type PlaceholderRow = {
  readonly kind: 'placeholder';
  readonly label: string;
};

type BranchRow = {
  readonly kind: 'branch';
  readonly label: string;
  readonly isCurrent: boolean;
  readonly onSelect: () => void;
};

export type PickableRow = OptionRow | BranchRow;

type SectionRow = PickableRow | PlaceholderRow;

export type DiffViewSection = {
  readonly label: string;
  readonly hint?: string;
  readonly rows: ReadonlyArray<SectionRow>;
};

type Params = {
  readonly commits: ReadonlyArray<BranchCommit>;
  readonly query: string;
  readonly baseBranch: string | null;
  readonly status: WorktreeStatus | null;
  readonly branches: ReadonlyArray<ExploreGroup>;
};

type CommitSectionParams = {
  readonly label: string;
  readonly emptyLabel: string;
  readonly commits: ReadonlyArray<BranchCommit>;
  readonly needle: string;
};

const commitSectionOf = ({
  label,
  emptyLabel,
  commits,
  needle,
}: CommitSectionParams): ReadonlyArray<DiffViewSection> => {
  const matches = commits.filter(
    (commit) =>
      commit.shortSha.toLowerCase().includes(needle) ||
      commit.subject.toLowerCase().includes(needle),
  );
  if (matches.length > 0) {
    return [
      {
        label,
        rows: matches.map((commit) => ({
          kind: 'option',
          view: { kind: 'commit', sha: commit.sha },
          label: commit.subject,
          commit,
        })),
      },
    ];
  }
  return needle === '' ? [{ label, rows: [{ kind: 'placeholder', label: emptyLabel }] }] : [];
};

export const diffViewSectionsOf = ({
  commits,
  query,
  baseBranch,
  status,
  branches,
}: Params): ReadonlyArray<DiffViewSection> => {
  const needle = query.trim().toLowerCase();
  const base = baseWordOf({ baseBranch });
  const branchSections = branches.flatMap((group): ReadonlyArray<DiffViewSection> => {
    const rows = group.rows.filter((row) => row.label.toLowerCase().includes(needle));
    return rows.length === 0
      ? []
      : [
          {
            label: `branches in ${group.label}`,
            rows: rows.map(({ label, isCurrent, onSelect }) => ({
              kind: 'branch',
              label,
              isCurrent,
              onSelect,
            })),
          },
        ];
  });

  return [
    ...branchSections,
    {
      label: 'compare',
      hint: `everything this branch changes vs ${base}, uncommitted edits included`,
      rows: [{ kind: 'option', view: { kind: 'branch' }, label: `branch vs ${base}` }],
    },
    {
      label: 'currently editing',
      rows: [
        { kind: 'option', view: { kind: 'working', scope: 'all' }, label: 'working tree' },
        { kind: 'option', view: { kind: 'working', scope: 'staged' }, label: 'staged only' },
        { kind: 'option', view: { kind: 'working', scope: 'unstaged' }, label: 'unstaged only' },
      ],
    },
    ...commitSectionOf({
      label: 'ready to push',
      emptyLabel: 'nothing to push',
      commits: commits.filter((commit) => !commit.pushed),
      needle,
    }),
    ...commitSectionOf({
      label: 'on origin',
      emptyLabel:
        status !== null && status.upstream == null
          ? 'branch not pushed yet'
          : 'no commits pushed yet',
      commits: commits.filter((commit) => commit.pushed),
      needle,
    }),
  ];
};
