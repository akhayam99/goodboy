import type { MenuEntry } from '@goodboy/ui';
import type { DiffView, WorktreeStatus } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import { baseWordOf } from './baseWordOf';

type Params = {
  readonly view: DiffView;
  readonly baseBranch: string | null;
  readonly status: WorktreeStatus | null;
  readonly fileCount: number | null;
  readonly onView: (view: DiffView) => void;
  readonly onCopyPatch: (() => void) | null;
};

type CountParams = {
  readonly count: number | null;
};

const EVERYTHING = 'everything';
const NOT_COMMITTED = 'not-committed';

const filesHintOf = ({ count }: CountParams): string | null => {
  if (count === null) {
    return null;
  }
  return count === 0 ? 'none' : countNoun({ count, one: 'file' });
};

type PickParams = {
  readonly picks: ReadonlyMap<string, () => void>;
};

const pickOf =
  ({ picks }: PickParams) =>
  (id: string): void =>
    picks.get(id)?.();

export const compareEntriesOf = ({
  view,
  baseBranch,
  status,
  fileCount,
  onView,
  onCopyPatch,
}: Params): ReadonlyArray<MenuEntry> => {
  const uncommitted = status?.workingTree.kind === 'known' ? status.workingTree.changed : null;
  return [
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
    ...(onCopyPatch === null
      ? []
      : [
          {
            kind: 'item',
            key: 'copy-patch',
            label: 'Copy as patch',
            onSelect: onCopyPatch,
          } as const,
        ]),
  ];
};
