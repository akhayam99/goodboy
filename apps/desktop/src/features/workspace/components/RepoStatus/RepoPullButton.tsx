import { Button } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
import type { RepoStatus } from '../../hooks/useRepoStatus';

type Props = {
  readonly status: Pick<RepoStatus, 'pullable' | 'pullingCount' | 'pull'>;
  readonly isNamingOnlyOne?: boolean;
};

const PULL_KEY = 'pull';

export const RepoPullButton = ({ status, isNamingOnlyOne = false }: Props) => {
  const { pullable, pullingCount, pull } = status;
  const pressed = usePressed();
  const [first, ...others] = pullable;
  const isBusy = pressed.pressedKey === PULL_KEY || (pullable.length === 0 && pullingCount > 1);
  const isOnlyOne = first !== undefined && others.length === 0;
  const isShown = isBusy || others.length > 0 || (isOnlyOne && isNamingOnlyOne);
  if (!isShown) {
    return null;
  }
  return (
    <Button
      size="xs"
      variant="primary"
      isBusy={isBusy}
      className="max-w-64 shrink-0"
      onClick={() =>
        void pressed.press({
          key: PULL_KEY,
          task: () => pull({ projectIds: pullable.map((project) => project.id) }),
        })
      }
    >
      <span className="min-w-0 truncate">
        {isOnlyOne && isNamingOnlyOne && !isBusy ? `Pull ${first.name}` : 'Pull all'}
      </span>
    </Button>
  );
};
