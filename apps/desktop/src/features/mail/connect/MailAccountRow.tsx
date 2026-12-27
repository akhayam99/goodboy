import type { MailAccount, WorkspaceId } from '@goodboy/types';
import { Button, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { Plug } from '@goodboy/ui/icons';
import { useState } from 'react';
import { useAppStore } from '../../../store';
import { MailAccountSwitch } from './MailAccountSwitch';
import { MAIL_MAC_COPY } from './mailMacCopy';

type Props = {
  readonly account: MailAccount;
  readonly workspaceId: WorkspaceId | null;
};

export const MailAccountRow = ({ account, workspaceId }: Props) => {
  const [isAsking, setIsAsking] = useState(false);
  const isMac = account.source === 'mac';

  return (
    <li className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center gap-default">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-ui text-foreground">{account.address}</span>
          <span className="truncate text-meta text-faint-foreground">
            {isMac ? MAIL_MAC_COPY.server : `App password, ${account.host}`}
          </span>
        </span>
        {workspaceId === null ? null : (
          <MailAccountSwitch account={account} workspaceId={workspaceId} />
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
