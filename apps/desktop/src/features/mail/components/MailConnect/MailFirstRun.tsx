import type { WorkspaceId } from '@goodboy/types';
import { MailConnectFacts } from './MailConnectFacts';
import { MailConnectForm } from './MailConnectForm';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const MailFirstRun = ({ workspaceId }: Props) => (
  <div className="flex min-w-0 max-w-120 flex-col gap-section">
    <div className="flex min-w-0 flex-col gap-1">
      <h2 className="text-heading text-foreground">Connect your mail</h2>
      <p className="text-prose text-muted-foreground">
        Goodboy puts what needs you first. Nothing in your mailbox changes.
      </p>
    </div>
    <MailConnectForm workspaceId={workspaceId} />
    <MailConnectFacts />
  </div>
);
