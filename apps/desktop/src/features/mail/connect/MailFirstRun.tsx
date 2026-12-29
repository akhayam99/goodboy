import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { useMailMacWay } from '../hooks/useMailMacWay';
import { MailConnectGuide } from './MailConnectGuide';
import { MailMacConnect } from './MailMacConnect';
import { MailMacUnread } from './MailMacUnread';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const MailFirstRun = ({ workspaceId }: Props) => {
  const { way, readAgain } = useMailMacWay();
  const isGuided = useAppStore(
    (state) => (state.mailConnects[workspaceId]?.mailbox ?? null) !== null,
  );
  const isMacOffered = way !== 'reading' && way !== 'unread' && way !== 'unsupported';

  return (
    <div className="flex min-w-0 max-w-120 flex-col gap-section">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-heading text-foreground">Connect your mail</h2>
        <p className="text-prose text-muted-foreground">
          What needs you comes first. Nothing in your mailbox changes.
        </p>
      </div>
      {isMacOffered && !isGuided ? (
        <MailMacConnect
          key={workspaceId}
          workspaceId={workspaceId}
          access={way}
          emphasis="primary"
          hasHint
        />
      ) : null}
      {way === 'unread' && !isGuided ? <MailMacUnread onRetry={readAgain} /> : null}
      {way === 'reading' && !isGuided ? null : (
        <MailConnectGuide key={`guide-${workspaceId}`} workspaceId={workspaceId} way={way} />
      )}
    </div>
  );
};
