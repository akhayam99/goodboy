import { useEffect, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { Button, Notice, formatError } from '@goodboy/ui';
import { integrationLabel } from '../../../shared/utils/integrationLabel';
import { useAppStore } from '../../../store';
import type { ToolNeed } from '../../../store/slices/tool-needs/state';
import { isToolConnected } from '../isToolConnected';
import { ToolDoor } from '../ToolDoor';

type Props = {
  readonly sessionId: SessionId;
  readonly need: ToolNeed;
};

const READS = 'An agent waits to read from it, and goes on by itself.';
const WRITES = 'Nothing was sent. Ask the agent again after.';

export const ToolNeedRow = ({ sessionId, need }: Props) => {
  const { tool, workspaceId, isReading } = need;
  const [isOpen, setIsOpen] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isConnected = useAppStore((state) => isToolConnected({ state, workspaceId, tool }));
  const closeToolNeed = useAppStore((state) => state.closeToolNeed);
  const declineToolNeed = useAppStore((state) => state.declineToolNeed);
  const label = integrationLabel({ provider: tool });
  const done = () => closeToolNeed({ sessionId, tool });
  const close = () => {
    setIsOpen(false);
    if (isConnected) {
      done();
    }
  };

  const isMetElsewhere = isConnected && !isOpen;
  useEffect(() => {
    if (isMetElsewhere) {
      closeToolNeed({ sessionId, tool });
    }
  }, [isMetElsewhere, closeToolNeed, sessionId, tool]);

  const goOn = async () => {
    setIsLeaving(true);
    try {
      await declineToolNeed({ sessionId, tool });
    } catch (failure) {
      setError(formatError(failure));
      setIsLeaving(false);
    }
  };

  if (isOpen) {
    return (
      <ToolDoor
        workspaceId={workspaceId}
        tool={tool}
        need={isReading ? 'read' : 'write'}
        onDone={done}
        onClose={close}
      />
    );
  }
  if (isConnected) {
    return null;
  }
  return (
    <Notice
      tone="warning"
      placement="row"
      title={`${label} isn't connected here`}
      body={error ?? (isReading ? READS : WRITES)}
      actions={
        <>
          <Button size="sm" onClick={() => setIsOpen(true)}>
            Connect {label}
          </Button>
          <Button size="sm" variant="quiet" isBusy={isLeaving} onClick={() => void goOn()}>
            Go on without it
          </Button>
        </>
      }
    />
  );
};
