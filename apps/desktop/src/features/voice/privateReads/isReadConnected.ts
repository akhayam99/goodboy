import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { slackBindingOf } from '../../team/look/slackBindingOf';
import type { PrivateReadId } from './privateReadTypes';

type Params = {
  readonly read: PrivateReadId;
  readonly state: Pick<
    AppStore,
    'mailAccounts' | 'mailWorkspaceAccounts' | 'workspaceIntegrations'
  >;
  readonly workspaceId: WorkspaceId | null;
};

export const isReadConnected = ({ read, state, workspaceId }: Params): boolean => {
  if (workspaceId === null || read === 'meetings') {
    return true;
  }
  if (read === 'mail') {
    return (
      state.mailAccounts === null ||
      state.mailWorkspaceAccounts.some((account) => account.workspaceId === workspaceId)
    );
  }
  return (
    state.workspaceIntegrations[workspaceId] === undefined ||
    slackBindingOf({ state, workspaceId }) !== null
  );
};
