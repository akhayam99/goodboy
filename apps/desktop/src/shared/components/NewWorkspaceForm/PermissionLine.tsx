import { useId, useState } from 'react';
import { Button } from '@goodboy/ui';
import { newSessionsLineOf } from '../../copy/newSessionsLineOf';
import { PermissionChoice } from './PermissionChoice';
import type { WorkspaceDraft } from './useWorkspaceDraft';

type Props = {
  readonly draft: Pick<WorkspaceDraft, 'permissionMode' | 'setPermissionMode' | 'reconnectOffer'>;
  readonly canChange: boolean;
  readonly isBusy: boolean;
};

export const PermissionLine = ({ draft, canChange, isBusy }: Props) => {
  const choiceId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const line = newSessionsLineOf({ mode: draft.permissionMode });

  return (
    <div className="flex flex-col gap-tight">
      {canChange ? (
        <div className="flex flex-wrap items-center gap-tight text-meta text-muted-foreground">
          <p>{line}</p>
          <Button
            size="xs"
            variant="quiet"
            isFlush
            disabled={isBusy}
            aria-label="Change what new sessions start with"
            aria-expanded={isOpen}
            aria-controls={choiceId}
            onClick={() => setIsOpen((wasOpen) => !wasOpen)}
          >
            {isOpen ? 'Done' : 'Change'}
          </Button>
        </div>
      ) : (
        <p className="text-meta text-faint-foreground">{`${line} You can change it in Rules.`}</p>
      )}
      {draft.reconnectOffer === null ? null : (
        <p className="text-meta text-faint-foreground">
          {`If you reconnect ${draft.reconnectOffer.candidate.workspaceName}, it keeps the permissions it had.`}
        </p>
      )}
      <div id={choiceId} className="empty:hidden">
        {isOpen ? (
          <PermissionChoice
            mode={draft.permissionMode}
            isBusy={isBusy}
            onChange={draft.setPermissionMode}
          />
        ) : null}
      </div>
    </div>
  );
};
