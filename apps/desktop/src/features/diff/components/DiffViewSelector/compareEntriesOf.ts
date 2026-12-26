import type { MenuChoice, MenuEntry } from '@goodboy/ui';
import type { BranchCommit, DiffView, WorktreeStatus } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import { formatAdaptiveAge } from '../../../../shared/utils/time/formatAdaptiveAge';
import type { ExploreGroup } from '../../FilesMode/exploreGroupsOf';
import { baseWordOf } from './baseWordOf';

type Params = {
  readonly view: DiffView;
  readonly commits: ReadonlyArray<BranchCommit>;
  readonly query: string;
  readonly baseBranch: string | null;
  readonly status: WorktreeStatus | null;
  readonly fileCount: number | null;
  readonly branches: ReadonlyArray<ExploreGroup>;
  readonly now: number;
  readonly onView: (view: DiffView) => void;
  readonly onCopyPatch: (() => void) | null;
};

type CountParams = {
  readonly count: number | null;
};

type PickParams = {
  readonly picks: ReadonlyMap<string, () => void>;
};

const LIST_CAP = 100;
const EVERYTHING = 'everything';
const NOT_COMMITTED = 'not-committed';

const filesHintOf = ({ count }: CountParams): string | null => {
  if (count === null) {
    return null;
  }
  return count === 0 ? 'none' : countNoun({ count, one: 'file' });
};

const pickOf =
  ({ picks }: PickParams) =>
  (id: string): void =>
    picks.get(id)?.();

export const compareEntriesOf = ({
  view,
  commits,
  query,
  baseBranch,
  status,
  fileCount,
  branches,
  now,
  onView,
  onCopyPatch,
}: Params): ReadonlyArray<MenuEntry> => {
  const needle = query.trim().toLowerCase();
  const isMatch = ({ shortSha, subject }: BranchCommit): boolean =>
    [shortSha, subject].some((text) => text.toLowerCase().includes(needle));
  const choiceOf = ({ sha, subject, timestamp }: BranchCommit): MenuChoice => ({
    id: sha,
    label: subject,
    isCurrent: view.kind === 'commit' && view.sha === sha,
    hint: formatAdaptiveAge({ at: timestamp * 1000, now }),
  });
  const entryOf = ({ id, label, rows }: ExploreGroup): MenuEntry => ({
    kind: 'radio',
    key: `branch:${id}`,
    label: `Branch in ${label}`,
    choices: rows.map((row) => ({ id: row.id, label: row.label, isCurrent: row.isCurrent })),
    onSelect: pickOf({ picks: new Map(rows.map((row) => [row.id, row.onSelect])) }),
  });
  const uncommitted = status?.workingTree.kind === 'known' ? status.workingTree.changed : null;
  const commitChoices = commits.filter(isMatch).map(choiceOf);
  const commitEntries: ReadonlyArray<MenuEntry> =
    commitChoices.length === 0
      ? []
      : [
          {
            kind: 'radio',
            key: 'commits',
            label: commits.length < LIST_CAP ? 'One commit' : `One commit, the latest ${LIST_CAP}`,
            choices: commitChoices,
            onSelect: pickOf({
              picks: new Map(
                commits.map(({ sha }) => [sha, () => onView({ kind: 'commit', sha })]),
              ),
            }),
          },
        ];
  if (needle !== '') {
    return commitChoices.length === 0
      ? [{ kind: 'header', key: 'nothing', label: 'No commit matches' }]
      : commitEntries;
  }
  return [
    ...branches.map(entryOf),
    {
      kind: 'radio',
      key: 'compare',
      label: 'Show',
      choices: [
        {
          id: EVERYTHING,
          label: `Everything against ${baseWordOf({ baseBranch })}`,
          isCurrent: view.kind === 'branch',
          hint: filesHintOf({ count: fileCount }),
        },
        {
          id: NOT_COMMITTED,
          label: 'Not committed',
          isCurrent: view.kind === 'working',
          hint: filesHintOf({ count: uncommitted }),
        },
      ],
      onSelect: pickOf({
        picks: new Map([
          [EVERYTHING, () => onView({ kind: 'branch' })],
          [NOT_COMMITTED, () => onView({ kind: 'working', scope: 'all' })],
        ]),
      }),
    },
    ...commitEntries,
    ...(onCopyPatch === null
      ? []
      : [
          { kind: 'separator', key: 'end' } as const,
          {
            kind: 'item',
            key: 'copy-patch',
            label: 'Copy as patch',
            onSelect: onCopyPatch,
          } as const,
        ]),
  ];
};
