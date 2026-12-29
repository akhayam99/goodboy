import type { MailAccount, WorkspaceId } from '@goodboy/types';
import { Button, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { Plug } from '@goodboy/ui/icons';
import { useState } from 'react';
import { useAppStore } from '../../../store';
import { isMailRefused } from '../../../store/slices/mail/isMailRefused';
import { MailAccountSwitch } from './MailAccountSwitch';
import { mailConnectDraftOf } from './mailConnectDraftOf';
import { MAIL_MAC_COPY } from './mailMacCopy';

type Props = {
  readonly account: MailAccount;
  readonly workspaceId: WorkspaceId | null;
  readonly onGuide: (() => void) | null;
};

export const MailAccountRow = ({ account, workspaceId, onGuide }: Props) => {
  const [isAsking, setIsAsking] = useState(false);
  const isMac = account.source === 'mac';
  const isRefused = useAppStore((state) =>
    isMailRefused({ inboxes: state.mailInboxes, accountId: account.id }),
  );
  const draft = isMac || isRefused ? mailConnectDraftOf({ account }) : null;
  const guideLabel = isMac ? 'Read without Mail' : 'Connect again';

  return (
    <li className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center gap-default">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-ui text-foreground">{account.address}</span>
          <span className="truncate text-meta text-faint-foreground">
            {isMac ? MAIL_MAC_COPY.server : `App password, ${account.host}`}
          </span>
          {workspaceId === null || draft === null || onGuide === null ? null : (
            <Button
              size="sm"
              variant="quiet"
              isFlush
              className="self-start"
              aria-label={`${guideLabel}, ${account.address}`}
              onClick={() => {
                useAppStore.getState().keepMailConnect({ workspaceId, draft });
                onGuide();
              }}
            >
              {guideLabel}
            </Button>
          )}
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
