import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Button, SHEET_CLASSES, ScrollFade, cn, formatError } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { isTypingTarget } from '../../../shared/keyboard/isTypingTarget';
import { useAppStore } from '../../../store';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { firstFolderOf } from '../../../store/slices/projects/firstFolderOf';
import { SETUP_TITLE } from '../setupTitle';
import { enterWizardStep, finishWizard, pauseWizard } from '../onboardingSettings';
import { AgentStep } from './AgentStep';
import { BackupStep } from './BackupStep';
import { CodeStep } from './CodeStep';
import { applyDefaultAgent, saveDefaultAgent } from './defaultAgent';
import { LaunchStep } from './LaunchStep';
import { TaskStep } from './TaskStep';
import { useLaunchAgent } from './useLaunchAgent';
import { currentStepOf, type WizardStepId } from './wizardSteps';

type Props = {
  readonly workspaceId: WorkspaceId | null;
  readonly onClose: () => void;
};

type CreatedParams = {
  readonly workspaceId: WorkspaceId;
};

type LeaveParams = {
  readonly settle: () => Promise<void>;
};

type TargetParams = {
  readonly target: EventTarget | null;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLDivElement>;
};

const isControl = ({ target }: TargetParams): boolean =>
  target instanceof HTMLElement && target.closest('button, a, summary') !== null;

export const FirstLaunch = ({ workspaceId: openedOn, onClose }: Props) => {
  const [workspaceId, setWorkspaceId] = useState<WorkspaceId | null>(openedOn);
  const [madeHere, setMadeHere] = useState<WorkspaceId | null>(null);
  const [changing, setChanging] = useState<WizardStepId | null>(null);
  const [hasBackup, setHasBackup] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const setCurrentWorkspace = useAppStore((state) => state.setCurrentWorkspace);
  const disconnectWorkspace = useAppStore((state) => state.disconnectWorkspace);
  const reportError = useAppStore((state) => state.reportError);
  const chooseBackup = useAppStore((state) => state.chooseBackupImportFile);
  const folder = useAppStore((state) => firstFolderOf({ state, workspaceId }));
  const isOpeningBackup = useAppStore((state) => state.backupImportPhase !== 'idle');
  const agent = useLaunchAgent({ workspaceId });
  const { agentId } = agent;
  const hasWorkspace = workspaceId !== null && folder !== null;
  const step = currentStepOf({ changing, hasAgent: agentId !== null, hasWorkspace });
  const isLocked = isBusy || isClosing;

  useEffect(() => {
    containerRef.current?.focus();
  }, [step]);

  useEffect(() => {
    void enterWizardStep({ step });
  }, [step]);

  const leave = ({ settle }: LeaveParams): void => {
    if (isClosing) {
      return;
    }
    setIsClosing(true);
    void settle();
    onClose();
  };

  const dropReplaced = async (): Promise<void> => {
    if (madeHere === null) {
      return;
    }
    const hasSessions = useAppStore
      .getState()
      .sessions.some((session) => session.workspaceId === madeHere);
    if (hasSessions) {
      return;
    }
    await disconnectWorkspace(madeHere).catch((error: unknown) =>
      reportError({
        recovery: CHECK_STATE,
        title: 'The workspace you changed is still in the list',
        error,
        severity: 'warning',
      }),
    );
  };

  const onCreated = async ({ workspaceId: created }: CreatedParams): Promise<void> => {
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      if (agentId !== null) {
        await saveDefaultAgent({ providerId: agentId });
      }
      await setCurrentWorkspace({ id: created });
      await applyDefaultAgent({ workspaceId: created });
      await dropReplaced();
      setWorkspaceId(created);
      setMadeHere(created);
      setChanging(null);
    } catch (error) {
      setWorkspaceError(formatError(error));
    } finally {
      setIsBusy(false);
    }
  };

  const pressPrimary = ({ event }: KeyParams): void => {
    const isPlainEnter =
      event.key === 'Enter' &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing;
    if (!isPlainEnter || isTypingTarget(event.target) || isControl({ target: event.target })) {
      return;
    }
    const primary = containerRef.current?.querySelector<HTMLButtonElement>(
      '[data-launch-primary]:not(:disabled)',
    );
    if (primary === null || primary === undefined) {
      return;
    }
    event.preventDefault();
    primary.click();
  };

  const openBackup = async (): Promise<void> => {
    await chooseBackup();
    setHasBackup(useAppStore.getState().backupImportPreview !== null);
  };

  const closeBackup = (): void => {
    setHasBackup(false);
    if (workspaceId !== null) {
      return;
    }
    const { workspaces, projects } = useAppStore.getState();
    const back = workspaces.find(({ id }) =>
      projects.some((project) => project.workspaceId === id),
    );
    if (back === undefined) {
      return;
    }
    void setCurrentWorkspace({ id: back.id }).then(
      () => setWorkspaceId(back.id),
      (error: unknown) => setWorkspaceError(formatError(error)),
    );
  };

  const isCodeOpen = step === 'workspace' && !hasBackup;
  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Goodboy setup"
      tabIndex={-1}
      data-step={step}
      onKeyDown={(event) => pressPrimary({ event })}
      className="fixed inset-0 z-onboarding grid grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-backdrop-cover outline-none"
    >
      <header
        data-tauri-drag-region="deep"
        className="grid h-10 grid-cols-[1fr_auto_1fr] items-center px-tight"
      >
        <span />
        <span className="text-meta text-muted-foreground">Goodboy</span>
        <div className="flex justify-end">
          <Button
            variant="quiet"
            size="sm"
            disabled={isLocked}
            onClick={() => leave({ settle: pauseWizard })}
          >
            Set up later
          </Button>
        </div>
      </header>
      <div
        className={cn(
          'mx-tight mb-tight flex min-h-0 flex-col overflow-hidden bg-background',
          SHEET_CLASSES.pushed,
        )}
      >
        <ScrollFade className="min-h-0 flex-1">
          <div className="flex min-h-full flex-col items-center px-inset py-section">
            <div className="flex w-full max-w-160 flex-col gap-section">
              <div className="flex flex-col gap-1">
                <h2 className="text-display text-foreground">{SETUP_TITLE}</h2>
                <p className="text-prose text-muted-foreground">
                  You say what should get done. Agents do it in a branch of their own. Nothing is
                  pushed until you say so.
                </p>
              </div>
              <ol aria-live="polite" className="flex flex-col">
                {hasBackup ? (
                  <BackupStep onDone={closeBackup} />
                ) : (
                  <AgentStep
                    agent={agent}
                    isCurrent={step === 'agents'}
                    isLocked={isLocked}
                    onChange={() => setChanging('agents')}
                    onChosen={() => setChanging(null)}
                  />
                )}
                <CodeStep
                  key={`code:${workspaceId ?? 'none'}`}
                  status={isCodeOpen ? 'current' : hasWorkspace ? 'done' : 'later'}
                  workspaceId={hasWorkspace ? workspaceId : null}
                  replacedWorkspaceId={madeHere}
                  isLocked={isLocked}
                  error={workspaceError}
                  onChange={() => setChanging('workspace')}
                  onKeep={() => setChanging(null)}
                  onCreated={(params) => void onCreated(params)}
                />
                {step === 'first-session' && !hasBackup && hasWorkspace && agentId !== null ? (
                  <TaskStep
                    key={`task:${workspaceId}`}
                    workspaceId={workspaceId}
                    folder={folder}
                    agentId={agentId}
                    isLocked={isLocked}
                    onStarted={() => leave({ settle: finishWizard })}
                  />
                ) : (
                  <LaunchStep ordinal={3} status="later" title="Your first task" isLast />
                )}
              </ol>
              {hasBackup || workspaceId !== null ? null : (
                <p className="flex items-center gap-1 text-meta text-faint-foreground">
                  Coming from another Mac?
                  <Button
                    size="xs"
                    variant="quiet"
                    isBusy={isOpeningBackup}
                    onClick={() => void openBackup()}
                  >
                    Open your backup
                  </Button>
                </p>
              )}
            </div>
          </div>
        </ScrollFade>
      </div>
    </div>
  );
};
