import { useEffect, useState } from 'react';
import { StartRun } from '../../../../../../features/session/components/StartRun/StartRun';
import { SESSION, WORKSPACE_ID, seedWorkflowScene } from '../../workflowSeed';
import { TargetFrame } from './TargetFrame';

const FRAME_WIDTH = 720;

export const StartFormScene = () => {
  const [isSeeded, setIsSeeded] = useState(false);
  useEffect(() => {
    seedWorkflowScene();
    setIsSeeded(true);
  }, []);
  return (
    <TargetFrame width={FRAME_WIDTH} className="flex flex-col gap-2 p-6">
      {isSeeded ? <StartRun workspaceId={WORKSPACE_ID} sessionId={SESSION.id} /> : null}
    </TargetFrame>
  );
};
