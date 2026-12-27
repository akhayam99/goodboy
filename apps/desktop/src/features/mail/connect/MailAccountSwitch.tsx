import type { MailAccount, WorkspaceId } from '@goodboy/types';
import { Switch } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../store';

type Props = {
  readonly account: MailAccount;
  readonly workspaceId: WorkspaceId;
};

type ShowParams = { readonly isNext: boolean };

export const MailAccountSwitch = ({ account, workspaceId }: Props) => {
  const ids = useAppStore(
    useShallow((state) =>
      state.mailWorkspaceAccounts
        .filter((row) => row.workspaceId === workspaceId)
        .map((row) => row.accountId),
    ),
  );

  const show = ({ isNext }: ShowParams): void => {
    const all = useAppStore.getState().mailAccounts ?? [];
    void useAppStore.getState().setWorkspaceMailAccounts({
      workspaceId,
      accountIds: all
        .map((entry) => entry.id)
        .filter((id) => (id === account.id ? isNext : ids.includes(id))),
    });
  };

  return (
    <Switch
      ariaLabel={`Show ${account.address} in this workspace`}
      checked={ids.includes(account.id)}
      onChange={(isNext) => show({ isNext })}
    />
  );
};
