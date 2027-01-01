import { FieldError } from '@goodboy/ui';
import type { WorktreePlace } from '../../../../worktree/worktreePlace';

type Props = {
  readonly place: WorktreePlace;
  readonly error: string | null;
  readonly errorId: string;
};

export const WorktreePlaceHelp = ({ place, error, errorId }: Props) => {
  const path = place.path ?? place.defaultPath;
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {path === null ? (
        <span>In each repository, under .goodboy/worktrees</span>
      ) : (
        <span className="wrap-anywhere text-code text-foreground">{path}</span>
      )}
      {place.isThere ? null : (
        <span role="status" className="text-warning">
          {place.hasLostMark
            ? 'Choose this folder again to keep using it.'
            : "This folder isn't there now. Connect its disk or change the folder."}
        </span>
      )}
      {error === null ? null : <FieldError id={errorId} error={error} />}
    </span>
  );
};
