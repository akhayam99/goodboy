import { RefreshCw } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, IconButton } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
import type { RepoStatus } from '../../hooks/useRepoStatus';
import { repoCheckLineOf } from './repoCheckLineOf';

type Props = {
  readonly status: RepoStatus;
};

const PULL_KEY = 'pull';

export const RepoStatusLine = ({ status }: Props) => {
  const { behind, pullable, isChecking, checkedAt, recheck, pull } = status;
  const pressed = usePressed();
  const [first, ...others] = pullable;
  const isPulling = pressed.pressedKey === PULL_KEY;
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
      {first !== undefined || isPulling ? (
        <Button
          size="xs"
          variant="primary"
          isBusy={isPulling}
          busyLabel="Pulling"
          className="max-w-64 shrink-0"
          onClick={() =>
            void pressed.press({
              key: PULL_KEY,
              task: () => pull({ projectIds: pullable.map((project) => project.id) }),
            })
          }
        >
          <span className="min-w-0 truncate">
            {first === undefined || others.length > 0 ? 'Pull all' : `Pull ${first.name}`}
          </span>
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
