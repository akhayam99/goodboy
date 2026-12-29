import { RefreshCw } from '@goodboy/ui/icons';
import { ICON_SIZE, IconButton } from '@goodboy/ui';
import type { RepoStatus } from '../../hooks/useRepoStatus';

type Props = {
  readonly status: Pick<RepoStatus, 'isChecking' | 'recheck'>;
};

export const RepoCheckButton = ({ status }: Props) => (
  <IconButton
    variant="ghost"
    icon={RefreshCw}
    iconSize={ICON_SIZE.row}
    label="Check now"
    size="xs"
    busy={status.isChecking}
    onClick={status.recheck}
    className="shrink-0"
  />
);
