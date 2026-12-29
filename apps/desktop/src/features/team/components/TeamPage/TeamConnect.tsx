import type { WorkspaceId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import { useState } from 'react';
import { ToolDoor } from '../../../connect/ToolDoor';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly isAgain: boolean;
};

export const TeamConnect = ({ workspaceId, isAgain }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  if (isOpen) {
    return (
      <ToolDoor
        workspaceId={workspaceId}
        tool="slack"
        onDone={() => setIsOpen(false)}
        onClose={() => setIsOpen(false)}
      />
    );
  }
  if (isAgain) {
    return (
      <Notice
        tone="warning"
        placement="inline"
        role="alert"
        title="Slack asks you to connect again"
        actions={
          <Button variant="secondary" onClick={() => setIsOpen(true)}>
            Connect
          </Button>
        }
      />
    );
  }
  return (
    <div className="flex min-w-0 max-w-120 flex-col items-start gap-default">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-heading text-foreground">Connect your Slack</h2>
        <p className="text-prose text-muted-foreground">
          Threads that wait for you come first, then the channels you follow.
        </p>
      </div>
      <Button onClick={() => setIsOpen(true)}>Connect Slack</Button>
    </div>
  );
};
