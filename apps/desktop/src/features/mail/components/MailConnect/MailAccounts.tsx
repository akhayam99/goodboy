import type { WorkspaceId } from '@goodboy/types';
import { Button, EmptyLine, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { MailAccountRow } from './MailAccountRow';
import { MailConnectFacts } from './MailConnectFacts';
import { MailConnectForm } from './MailConnectForm';

type Props = {
  readonly workspaceId: WorkspaceId | null;
};

const NO_MAILBOX = 'See what needs you in your mail. Your mailbox is read, never changed.';

export const MailAccounts = ({ workspaceId }: Props) => {
  const accounts = useAppStore((state) => state.mailAccounts);
  const [isAdding, setIsAdding] = useState(false);
  const [isErasing, setIsErasing] = useState(false);

  useEffect(() => {
    void useAppStore.getState().loadMailAccounts();
  }, []);

  if (accounts === null) {
    return null;
  }
  const isFormOpen = isAdding || accounts.length === 0;
  return (
    <div className="flex min-w-0 flex-col gap-default">
      {accounts.length === 0 ? <EmptyLine>{NO_MAILBOX}</EmptyLine> : null}
      {accounts.length === 0 ? null : (
        <ul className="flex min-w-0 flex-col gap-default">
          {accounts.map((account) => (
            <MailAccountRow key={account.id} account={account} workspaceId={workspaceId} />
          ))}
        </ul>
      )}
      {workspaceId === null || !isFormOpen ? null : (
        <>
          <MailConnectForm workspaceId={workspaceId} onConnected={() => setIsAdding(false)} />
          <MailConnectFacts />
        </>
      )}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-default">
        {isFormOpen || workspaceId === null ? null : (
          <Button variant="secondary" onClick={() => setIsAdding(true)}>
            Add a mailbox
          </Button>
        )}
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
          description="Removes every mailbox, its password and your marks. Your mail stays where it is."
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
