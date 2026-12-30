import type { WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useState } from 'react';
import { ToolDoor } from '../../../connect/ToolDoor';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const TeamRightsLine = ({ workspaceId }: Props) => {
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
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-tight">
      <p className="min-w-0 text-meta text-faint-foreground">
        Your key reads public channels only.
      </p>
      <Button variant="quiet" size="xs" onClick={() => setIsOpen(true)}>
        Connect again
      </Button>
    </div>
  );
};
