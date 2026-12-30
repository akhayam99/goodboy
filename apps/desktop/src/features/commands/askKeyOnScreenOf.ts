import { askKeyOf } from '../../shared/dock/askKeyOf';
import { teamThreadKeyOf } from '../../store/slices/team/teamThreadKeyOf';
import type { AppStore } from '../../store/store';
import { mailChatKeyOf } from '../mail/work/mailChatKeyOf';

type Params = {
  readonly state: Pick<AppStore, 'currentWorkspaceId' | 'teamOnScreen' | 'mailOnScreen'>;
};

export const askKeyOnScreenOf = ({ state }: Params): string | null => {
  const { currentWorkspaceId: workspaceId, teamOnScreen, mailOnScreen } = state;
  if (workspaceId === null) {
    return null;
  }
  const thread = teamOnScreen[workspaceId] ?? null;
  if (thread !== null) {
    return askKeyOf({ kind: 'thread', key: teamThreadKeyOf({ workspaceId, ...thread }) });
  }
  const rowHash = mailOnScreen[workspaceId] ?? null;
  return rowHash === null
    ? null
    : askKeyOf({ kind: 'mail', key: mailChatKeyOf({ workspaceId, rowHash }) });
};
