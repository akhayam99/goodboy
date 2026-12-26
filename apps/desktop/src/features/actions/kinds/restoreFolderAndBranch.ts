import type { DeletedBranch, MountId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { handDeletedMounts } from './handDeletedMounts';

type Params = {
  readonly getState: () => Pick<
    AppStore,
    'restoreDeletedBranch' | 'attachMount' | 'sessionProjectMounts'
  >;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly deletedId: DeletedBranch['id'];
};

export const restoreFolderAndBranch = async ({
  getState,
  sessionId,
  mountId,
  deletedId,
}: Params): Promise<void> => {
  const mount = (getState().sessionProjectMounts[sessionId] ?? []).find(
    (candidate) => candidate.mountId === mountId,
  );
  if (mount?.isAttached === true) {
    return;
  }
  await getState().restoreDeletedBranch({ id: deletedId });
  await getState().attachMount({ sessionId, mountId });
  handDeletedMounts.delete(mountId);
};
