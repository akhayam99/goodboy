import { useEffect, useState } from 'react';
import { useAppStore, useWorkspaces } from '../../../../store';
import { PROVIDER_LABEL } from '../../../providers/providerLabel';
import {
  ONBOARDING_PROGRESS_EVENT,
  getCompleted,
  getWizardState,
  isFinished as readFinished,
  markStepComplete,
} from '../../onboardingSettings';
import { currentStepOf, type WizardStepId } from '../../OnboardingWizard/wizardSteps';

export type OnboardingProgress = {
  readonly stoppedAt: WizardStepId | null;
  readonly agentName: string | null;
  readonly isWizardDone: boolean;
  readonly isFinished: boolean;
};

export const useOnboardingProgress = (): OnboardingProgress => {
  const [, setTick] = useState(0);

  useEffect(() => {
    const onChange = () => setTick((count) => count + 1);
    window.addEventListener(ONBOARDING_PROGRESS_EVENT, onChange);
    return () => window.removeEventListener(ONBOARDING_PROGRESS_EVENT, onChange);
  }, []);

  const workspaces = useWorkspaces();
  const currentWorkspaceId = useAppStore((state) => state.currentWorkspaceId);
  const workspaceId = currentWorkspaceId ?? workspaces[0]?.id ?? null;
  const readyId = useAppStore(
    (state) => state.providers.find((provider) => provider.connection === 'connected')?.id ?? null,
  );
  const hasProjects = useAppStore((state) =>
    state.projects.some((project) => project.workspaceId === workspaceId),
  );
  const isFirstTaskSaved = getCompleted().includes('first-session');
  const hasFinishedTask = useAppStore(
    (state) =>
      !isFirstTaskSaved &&
      (Object.values(state.sessionPhaseRuns).some((runs) =>
        runs.some((agent) => agent.status === 'completed'),
      ) ||
        Object.values(state.agentTurnState).some(
          (turn) => turn.kind === 'idle' || turn.kind === 'ended',
        )),
  );

  useEffect(() => {
    if (hasFinishedTask) {
      markStepComplete('first-session');
    }
  }, [hasFinishedTask]);

  const isWizardDone = getWizardState() === 'done';
  const hasAll = readyId !== null && hasProjects && (isFirstTaskSaved || hasFinishedTask);
  return {
    stoppedAt:
      isWizardDone || hasAll
        ? null
        : currentStepOf({ changing: null, hasAgent: readyId !== null, hasWorkspace: hasProjects }),
    agentName: readyId === null ? null : PROVIDER_LABEL[readyId],
    isWizardDone,
    isFinished: readFinished(),
  };
};
