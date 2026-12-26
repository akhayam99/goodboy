import type { MailAccount, WorkspaceId } from '@goodboy/types';
import { Button, ICON_SIZE, InlineConfirm, Switch } from '@goodboy/ui';
import { Plug } from '@goodboy/ui/icons';
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../store';
import { MAIL_MAC_COPY } from './mailMacCopy';

type Props = {
  readonly account: MailAccount;
  readonly workspaceId: WorkspaceId | null;
};

type ShowParams = { readonly isNext: boolean };

export const MailAccountRow = ({ account, workspaceId }: Props) => {
  const ids = useAppStore(
    useShallow((state) =>
      state.mailWorkspaceAccounts
        .filter((row) => row.workspaceId === workspaceId)
        .map((row) => row.accountId),
    ),
  );
  const [isAsking, setIsAsking] = useState(false);
  const isShown = ids.includes(account.id);
  const isMac = account.source === 'mac';

  const show = ({ isNext }: ShowParams): void => {
    if (workspaceId === null) {
      return;
    }
    const all = useAppStore.getState().mailAccounts ?? [];
    void useAppStore.getState().setWorkspaceMailAccounts({
      workspaceId,
      accountIds: all
        .map((entry) => entry.id)
        .filter((id) => (id === account.id ? isNext : ids.includes(id))),
    });
  };

  return (
    <li className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center gap-default">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-ui text-foreground">{account.address}</span>
          <span className="truncate text-meta text-faint-foreground">
            {isMac ? MAIL_MAC_COPY.server : account.host}
          </span>
        </span>
        {workspaceId === null ? null : (
          <Switch
            ariaLabel={`Show ${account.address} in this workspace`}
            checked={isShown}
            onChange={(isNext) => show({ isNext })}
          />
        )}
        <Button variant="quiet" intent="destructive" onClick={() => setIsAsking(true)}>
          Disconnect
        </Button>
      </div>
      {isAsking ? (
        <InlineConfirm
          role="danger"
          icon={<Plug size={ICON_SIZE.control} aria-hidden />}
          title={`Disconnect ${account.address}?`}
          description={isMac ? MAIL_MAC_COPY.kept : 'Its password is removed from this computer.'}
          confirmLabel="Disconnect"
          onConfirm={async () => {
            await useAppStore.getState().disconnectMailAccount({ accountId: account.id });
            setIsAsking(false);
          }}
          onCancel={() => setIsAsking(false)}
        />
      ) : null}
    </li>
  );
};
