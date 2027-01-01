import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../store';
import { NOW, SESSION, seedWorkflowScene } from '../workflowSeed';
import { mockSceneIpc } from '../mockSceneIpc';
import { WorkspaceFrame } from './WorkspaceFrame';

export const BootstrapMovingScene = () => {
  const [isSeeded, setIsSeeded] = useState(false);

  useEffect(() => {
    mockSceneIpc(() => undefined);
    seedWorkflowScene();
    const seeded = useAppStore.getState().projects[0];
    if (seeded === undefined) {
      return;
    }
    useAppStore.setState({
      projects: [{ ...seeded, name: 'cascadia', kind: 'repo' }],
      sessionProjectMounts: { [SESSION.id]: [] },
      selectedAgentId: {},
      bootstrapPhase: {
        [seeded.id]: {
          stage: 'moving',
          firstLapSessionId: SESSION.id,
          bootstrapSessionId: null,
          snapshotId: 'a'.repeat(40),
          worktreePath: '/mock/cascadia/.goodboy/worktrees/bootstrap',
          branch: 'goodboy/bootstrap',
          updatedAt: NOW,
        },
      },
      resumeBootstrapMove: () => new Promise(() => undefined),
    });
    setIsSeeded(true);
  }, []);

  return isSeeded ? <WorkspaceFrame session={SESSION} /> : null;
};
