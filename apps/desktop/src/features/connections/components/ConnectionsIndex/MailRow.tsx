import { useState } from 'react';
import type { MailAccount, WorkspaceId } from '@goodboy/types';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useAppStore } from '../../../../store';
import { mailAccountFailureOf } from '../../../../store/slices/mail/mailAccountFailureOf';
import { mailProblemOf } from '../../../mail/components/MailPage/mailProblemOf';
import { MailAccountRow } from '../../../mail/connect/MailAccountRow';
import { mailConnectDraftOf } from '../../../mail/connect/mailConnectDraftOf';
import { MailReconnect } from '../../../mail/connect/MailReconnect';
import { mailStateOf } from '../../model/mailStateOf';
import { AccountListRow } from './AccountListRow';

type Props = {
  readonly account: MailAccount;
  readonly workspaceId: WorkspaceId | null;
};

export const MailRow = ({ account, workspaceId }: Props) => {
  const { id, address, host, source } = account;
  const held = useAppStore((state) =>
    workspaceId === null ? undefined : state.mailConnects[workspaceId],
  );
  const failure = useAppStore((state) =>
    mailAccountFailureOf({ inboxes: state.mailInboxes, accountId: id }),
  );
  const [isOpen, setIsOpen] = useState(false);
  const [isConnecting, setIsConnecting] = useState(
    held !== undefined && held.mailbox !== null && held.address === address,
  );
  const Icon = CONCEPT_ICONS.mail;
  const state = mailStateOf({ failure });
  const draft = state.repair === 'renew' ? mailConnectDraftOf({ account }) : null;

  const close = (): void => {
    if (workspaceId !== null && held !== undefined) {
      useAppStore
        .getState()
        .keepMailConnect({ workspaceId, draft: { ...held, picked: null, mailbox: null } });
    }
    setIsConnecting(false);
  };

  return (
    <AccountListRow
      id={id}
      glyph={<Icon size={ICON_SIZE.control} aria-hidden />}
      name={address}
      detail={host}
      state={state}
      action={
        isConnecting ? (
          <Button size="sm" variant="ghost" onClick={close}>
            Close
          </Button>
        ) : workspaceId === null || draft === null ? null : (
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Connect again, ${address}`}
            onClick={() => {
              useAppStore.getState().keepMailConnect({ workspaceId, draft });
              setIsConnecting(true);
            }}
          >
            Connect again
          </Button>
        )
      }
      under={
        isConnecting && workspaceId !== null ? (
          <MailReconnect workspaceId={workspaceId} onConnected={() => setIsConnecting(false)} />
        ) : isOpen ? (
          <div className="flex min-w-0 flex-col gap-tight">
            {failure === null || state.tone !== 'warning' ? null : (
              <p className="text-meta text-muted-foreground">
                {mailProblemOf({ failure, source })}
              </p>
            )}
            <ul>
              <MailAccountRow account={account} workspaceId={workspaceId} onGuide={null} />
            </ul>
          </div>
        ) : null
      }
      onOpen={() => setIsOpen(!isOpen)}
    />
  );
};
