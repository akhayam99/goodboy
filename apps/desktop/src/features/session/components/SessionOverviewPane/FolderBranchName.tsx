import type { FolderGitProbe } from '@goodboy/types';
import { ICON_SIZE, MidTruncate } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';

type Props = {
  readonly probe: FolderGitProbe | null;
};

const BranchIcon = CONCEPT_ICONS.branch;

export const FolderBranchName = ({ probe }: Props) =>
  probe === null ||
  probe.state !== 'tracked' ||
  probe.commitCount === 0 ||
  probe.branch === null ? null : (
    <span className="flex min-w-0 max-w-1/2 items-center gap-1 text-meta text-muted-foreground">
      <BranchIcon size={ICON_SIZE.row} aria-hidden className="shrink-0" />
      <MidTruncate name={probe.branch} />
    </span>
  );
