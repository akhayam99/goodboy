import type { WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useState } from 'react';
import { useMailMacWay } from '../hooks/useMailMacWay';
import { MailConnectFacts } from './MailConnectFacts';
import { MailConnectForm } from './MailConnectForm';
import { MailMacConnect } from './MailMacConnect';
import { MailMacUnread } from './MailMacUnread';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const MailFirstRun = ({ workspaceId }: Props) => {
  const { way, readAgain } = useMailMacWay();
  const [isOtherOpen, setIsOtherOpen] = useState(false);
  const isMacOffered = way !== 'reading' && way !== 'unread' && way !== 'unsupported';
  const isOtherOffered = isMacOffered || way === 'unread';
  const isFormShown = way === 'unsupported' || (isOtherOffered && isOtherOpen);

  return (
    <div className="flex min-w-0 max-w-120 flex-col gap-section">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-heading text-foreground">Connect your mail</h2>
        <p className="text-prose text-muted-foreground">
          What needs you comes first. Nothing in your mailbox changes.
        </p>
      </div>
      {isMacOffered ? (
        <MailMacConnect
          key={workspaceId}
          workspaceId={workspaceId}
          access={way}
          emphasis="primary"
          hasHint
        />
      ) : null}
      {way === 'unread' ? <MailMacUnread onRetry={readAgain} /> : null}
      {isOtherOffered ? (
        <div className="flex">
          <Button
            variant="quiet"
            isFlush
            aria-expanded={isOtherOpen}
            onClick={() => setIsOtherOpen((isOpen) => !isOpen)}
          >
            Connect another way
          </Button>
        </div>
      ) : null}
      {isFormShown ? (
        <>
          <MailConnectForm
            workspaceId={workspaceId}
            submitVariant={isOtherOffered ? 'secondary' : 'primary'}
          />
          <MailConnectFacts />
        </>
      ) : null}
    </div>
  );
};
