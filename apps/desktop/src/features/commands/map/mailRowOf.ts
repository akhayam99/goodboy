import type { AppStore } from '../../../store/store';
import type { MailLookRow } from '../../mail/look/mailLookTypes';

type Params = {
  readonly state: AppStore;
  readonly rowHash: string;
};

export const mailRowOf = ({ state, rowHash }: Params): MailLookRow | null => {
  const { currentWorkspaceId: workspaceId } = state;
  const look = workspaceId === null ? undefined : state.mailLooks[workspaceId];
  return look?.rows.find(({ row }) => row.hash === rowHash) ?? null;
};
