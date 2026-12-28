import type { WorkspaceId } from '@goodboy/types';
import { Button, EmptyLine, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import { useEffect, useState } from 'react';
import { useAppStore } from '../../../store';
import { useMailMacWay } from '../hooks/useMailMacWay';
import { MailAccountRow } from './MailAccountRow';
import { MailConnectGuide } from './MailConnectGuide';
import { MailMacConnect } from './MailMacConnect';
import { MailMacUnread } from './MailMacUnread';

type Props = {
  readonly workspaceId: WorkspaceId | null;
};

const NO_MAILBOX = 'See what needs you in your mail.';

export const MailAccounts = ({ workspaceId }: Props) => {
  const accounts = useAppStore((state) => state.mailAccounts);
  const isGuided = useAppStore(
    (state) => workspaceId !== null && (state.mailConnects[workspaceId]?.mailbox ?? null) !== null,
  );
  const [isAdding, setIsAdding] = useState(isGuided);
  const [isErasing, setIsErasing] = useState(false);
  const { way, readAgain } = useMailMacWay();

  useEffect(() => {
    void useAppStore.getState().loadMailAccounts();
  }, []);

  const isLoaded = accounts !== null;
  if (!isLoaded) {
    return null;
  }
  const isFormOpen = isAdding || isGuided || accounts.length === 0;
  const add =
    isFormOpen || workspaceId === null ? null : (
      <Button variant="secondary" onClick={() => setIsAdding(true)}>
        Add a mailbox
      </Button>
    );
  const isMacOffered =
    workspaceId !== null && way !== 'reading' && way !== 'unread' && way !== 'unsupported';
  return (
    <div className="flex min-w-0 flex-col gap-default">
      {accounts.length === 0 ? <EmptyLine>{NO_MAILBOX}</EmptyLine> : null}
      {accounts.length === 0 ? null : (
        <ul className="flex min-w-0 flex-col gap-default">
          {accounts.map((account) => (
            <MailAccountRow
              key={account.id}
              account={account}
              workspaceId={workspaceId}
              onGuide={isGuided ? null : () => setIsAdding(true)}
            />
          ))}
        </ul>
      )}
      {workspaceId === null || !isFormOpen ? null : (
        <MailConnectGuide
          key={`guide-${workspaceId}`}
          workspaceId={workspaceId}
          way={way}
          isFlat
          onConnected={() => setIsAdding(false)}
        />
      )}
      {way === 'unread' && !isGuided ? <MailMacUnread onRetry={readAgain} /> : null}
      {isMacOffered && !isGuided ? (
        <MailMacConnect
          key={workspaceId}
          workspaceId={workspaceId}
          access={way}
          emphasis="secondary"
          beside={add}
        />
      ) : null}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-default">
        {isMacOffered ? null : add}
        {accounts.length === 0 ? null : (
          <Button variant="quiet" intent="destructive" onClick={() => setIsErasing(true)}>
            Erase mail data
          </Button>
        )}
      </div>
      {isErasing ? (
        <InlineConfirm
          role="danger"
          icon={<Trash2 size={ICON_SIZE.control} aria-hidden />}
          title="Erase mail data?"
          description="Your mail stays where it is."
          confirmLabel="Erase mail data"
          onConfirm={async () => {
            await useAppStore.getState().eraseMailData();
            setIsErasing(false);
          }}
          onCancel={() => setIsErasing(false)}
        />
      ) : null}
    </div>
  );
};
