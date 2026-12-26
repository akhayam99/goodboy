import { RefreshCw } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, IconButton } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
import type { RepoStatus } from '../../hooks/useRepoStatus';
import { repoCheckLineOf } from './repoCheckLineOf';

type Props = {
  readonly status: RepoStatus;
};

const PULL_ALL_KEY = 'pull-all';
const PULL_ALL_FROM = 2;

export const RepoStatusLine = ({ status }: Props) => {
  const { behind, pullableIds, isChecking, checkedAt, recheck, pull } = status;
  const pressed = usePressed();
  const isPullingAll = pressed.pressedKey === PULL_ALL_KEY;
  if (status.rows.size === 0) {
    return null;
  }
  return (
    <div
      role="group"
      aria-label="Updates from origin"
      data-repo-status=""
      className="flex min-h-7 min-w-0 items-center gap-tight"
    >
      {behind.behindCount === 0 ? null : (
        <span className="shrink-0 text-ui text-foreground">{behind.name}</span>
      )}
      <span className="min-w-0 flex-1 truncate text-meta text-muted-foreground">
        {repoCheckLineOf({ isChecking, checkedAt })}
      </span>
      {pullableIds.length >= PULL_ALL_FROM || isPullingAll ? (
        <Button
          size="xs"
          variant="primary"
          isBusy={isPullingAll}
          busyLabel="Pulling"
          onClick={() =>
            void pressed.press({
              key: PULL_ALL_KEY,
              task: () => pull({ projectIds: pullableIds }),
            })
          }
        >
          Pull all
        </Button>
      ) : null}
      <IconButton
        variant="ghost"
        icon={RefreshCw}
        iconSize={ICON_SIZE.row}
        label="Check now"
        tooltip="Check now"
        size="xs"
        busy={isChecking}
        onClick={recheck}
        className="shrink-0"
      />
    </div>
  );
};
