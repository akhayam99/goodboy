import type { WorkspaceId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import type { MailConnectDraft } from './state';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly draft: MailConnectDraft;
};

export const keepMailConnect = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId, draft }: Params): void => {
    set((state) => ({ mailConnects: { ...state.mailConnects, [workspaceId]: draft } }));
  };
};
