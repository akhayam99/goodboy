import { Chip, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { folderPlaceCopy } from '../../../../shared/copy/folderPlaceCopy';
import type { FolderGitRow } from './folderGitRowOf';

type Props = {
  readonly row: FolderGitRow;
  readonly branch: string | null;
};

export const FolderGitChips = ({ row, branch }: Props) => {
  const BranchIcon = CONCEPT_ICONS.branch;
  const hasCommits = row === 'in-place' || row === 'local';
  return (
    <span className="flex min-w-0 items-center gap-1">
      {hasCommits && branch !== null ? (
        <Chip
          className="min-w-0 rounded-md"
          kind="state"
          tone="neutral"
          icon={<BranchIcon size={ICON_SIZE.row} aria-hidden />}
          label={branch}
        />
      ) : null}
      <Chip
        className="shrink-0 rounded-md"
        kind="state"
        tone="neutral"
        label={row === 'local' ? folderPlaceCopy.onBranches : folderPlaceCopy.inTheFolder}
      />
    </span>
  );
};
