import type { MailAccount, WorkspaceId } from '@goodboy/types';
import { Switch } from '@goodboy/ui';
import { useAppStore } from '../../../store';

type Props = {
  readonly account: MailAccount;
  readonly workspaceId: WorkspaceId;
};

export const MailAccountSwitch = ({ account, workspaceId }: Props) => {
  const isShown = useAppStore((state) =>
    state.mailWorkspaceAccounts.some(
      (row) => row.workspaceId === workspaceId && row.accountId === account.id,
    ),
  );

  return (
    <Switch
      ariaLabel={`Show ${account.address} in this workspace`}
      checked={isShown}
      onChange={(isNext) =>
        void useAppStore
          .getState()
          .showMailAccount({ workspaceId, accountId: account.id, isShown: isNext })
      }
    />
  );
};
