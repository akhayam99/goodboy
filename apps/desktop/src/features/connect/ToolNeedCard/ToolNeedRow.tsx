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
  const { tool, workspaceId, isReading, isOpen, failure, ids } = need;
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isConnected = useAppStore((state) => isToolConnected({ state, workspaceId, tool }));
  const markToolNeedOpen = useAppStore((state) => state.markToolNeedOpen);
  const declineToolNeed = useAppStore((state) => state.declineToolNeed);
  const meetToolNeeds = useAppStore((state) => state.meetToolNeeds);
  const label = integrationLabel({ provider: tool });
  const open = () => markToolNeedOpen({ sessionId, tool, isOpen: true });
  const close = () => markToolNeedOpen({ sessionId, tool, isOpen: false });

  const shouldAnswer = isConnected && !isOpen && failure === null && ids.length > 0;
  useEffect(() => {
    if (shouldAnswer) {
      void meetToolNeeds({ workspaceId, tool });
    }
  }, [shouldAnswer, meetToolNeeds, workspaceId, tool]);

  const goOn = async () => {
    setIsBusy(true);
    try {
      await declineToolNeed({ sessionId, tool });
      setError(null);
    } catch (refusal) {
      setError(formatError(refusal));
    } finally {
      setIsBusy(false);
    }
  };

  const answerAgain = async () => {
    setIsBusy(true);
    await meetToolNeeds({ workspaceId, tool });
    setIsBusy(false);
  };

  if (isOpen) {
    return (
      <ToolDoor
        workspaceId={workspaceId}
        tool={tool}
        need={isReading ? 'read' : 'write'}
        onDone={close}
        onClose={close}
      />
    );
  }
  if (isConnected && failure !== null) {
    return (
      <Notice
        tone="danger"
        placement="row"
        role="alert"
        title={`${label} is connected, but the agent didn't hear it`}
        body={failure}
        actions={
          <Button size="sm" variant="secondary" isBusy={isBusy} onClick={() => void answerAgain()}>
            Retry
          </Button>
        }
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
          <Button size="sm" onClick={open}>
            Connect {label}
          </Button>
          <Button size="sm" variant="quiet" isBusy={isBusy} onClick={() => void goOn()}>
            Go on without it
          </Button>
        </>
      }
    />
  );
};
