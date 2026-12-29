import type { AutoDelegation } from '@goodboy/db';
import { folderPathOf } from '../../../../features/auto/folderPathOf';

type Params = {
  readonly delegation: AutoDelegation;
  readonly open: ReadonlyArray<AutoDelegation>;
};

const NOTE =
  '**Folder** An agent that waits for an answer left work in this folder that is not committed. Keep it: do not reset, check out, stash, delete or commit changes you did not make.';

export const pausedWorkNoteOf = ({ delegation, open }: Params): string | null => {
  const path = folderPathOf({ delegation });
  if (path === null) {
    return null;
  }
  const hasPausedWork = open.some(
    (other) =>
      other.id !== delegation.id &&
      other.state === 'paused' &&
      folderPathOf({ delegation: other }) === path,
  );
  return hasPausedWork ? NOTE : null;
};
