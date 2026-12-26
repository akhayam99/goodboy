import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore, useWorkspaces } from '../../../../store';
import {
  ONBOARDING_PROGRESS_EVENT,
  OPEN_WIZARD_EVENT,
  getWizardState,
  getWizardStep,
} from '../../onboardingSettings';
import { setupWorkspaceOf } from '../setupWorkspaceOf';
import { WIZARD_WINDOW_DECISION } from '../wizardWindowDecision';

export type OnboardingWizardState = {
  readonly isOpen: boolean;
  readonly workspaceId: WorkspaceId | null;
  readonly close: () => void;
};

type Params = {
  readonly isMainWindow: boolean;
};

export const useOnboardingWizard = ({ isMainWindow }: Params): OnboardingWizardState => {
  const workspaces = useWorkspaces();
  const currentWorkspaceId = useAppStore((s) => s.currentWorkspaceId);
  const projects = useAppStore((s) => s.projects);
  const workspace = setupWorkspaceOf({ workspaces, projects, currentId: currentWorkspaceId });
  const hasWorkspace = workspace !== null;
  const isHydrated = useAppStore((s) => s.hydrated);
  const [isOpen, setIsOpen] = useState(false);
  const isDecided = useRef(false);

  const decide = useCallback((isNextOpen: boolean) => {
    isDecided.current = true;
    WIZARD_WINDOW_DECISION.hasDecided = true;
    setIsOpen(isNextOpen);
  }, []);
  const close = useCallback(() => decide(false), [decide]);

  useEffect(() => {
    if (!isMainWindow) {
      return;
    }
    const onOpen = () => decide(true);
    const onProgress = () => {
      if (getWizardState() !== 'open') {
        setIsOpen(false);
      }
    };
    window.addEventListener(OPEN_WIZARD_EVENT, onOpen);
    window.addEventListener(ONBOARDING_PROGRESS_EVENT, onProgress);
    return () => {
      window.removeEventListener(OPEN_WIZARD_EVENT, onOpen);
      window.removeEventListener(ONBOARDING_PROGRESS_EVENT, onProgress);
    };
  }, [decide, isMainWindow]);

  useLayoutEffect(() => {
    if (isDecided.current || WIZARD_WINDOW_DECISION.hasDecided || !isHydrated || !isMainWindow) {
      return;
    }
    if (getWizardState() === 'open' && (getWizardStep() !== null || !hasWorkspace)) {
      decide(true);
    }
  }, [decide, hasWorkspace, isHydrated, isMainWindow]);

  return { isOpen, workspaceId: workspace?.id ?? null, close };
};
