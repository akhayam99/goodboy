import { useEffect, useRef, useState } from 'react';
import { Button, SHEET_CLASSES, ScrollFade, cn, formatError } from '@goodboy/ui';
import type { ConfigBundleImportResult, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { throwUntold } from '../../../store/slices/notifications/throwUntold';
import { firstFolderOf } from '../../../store/slices/projects/firstFolderOf';
import { importedFoldersLineOf } from '../../backup/importedFoldersLineOf';
import { SETUP_TITLE } from '../setupTitle';
import { enterWizardStep, finishWizard, pauseWizard } from '../onboardingSettings';
import { AgentStep } from './AgentStep';
import { BackupStep } from './BackupStep';
import { carryTask } from './carryTask';
import { CodeStep } from './CodeStep';
import { fillWorkspaceAgent, saveDefaultAgent } from './defaultAgent';
import { hasWorkspaceSessions } from './hasWorkspaceSessions';
import { LaunchStep } from './LaunchStep';
import { pressPrimary } from './pressPrimary';
import { setupWorkspaceOf } from './setupWorkspaceOf';
import { TaskStep } from './TaskStep';
import { useLaunchAgent } from './useLaunchAgent';
import { currentStepOf, type WizardStepId } from './wizardSteps';
import { comingFromLine } from './comingFromLine';

type Props = {
  readonly workspaceId: WorkspaceId | null;
  readonly onClose: () => void;
};

type CreatedParams = {
  readonly workspaceId: WorkspaceId;
};

type BackupParams = {
  readonly result: ConfigBundleImportResult | null;
};

type LeaveParams = {
  readonly settle: () => Promise<void>;
};

export const FirstLaunch = ({ workspaceId: openedOn, onClose }: Props) => {
  const [workspaceId, setWorkspaceId] = useState<WorkspaceId | null>(openedOn);
  const [madeHere, setMadeHere] = useState<WorkspaceId | null>(null);
  const [changing, setChanging] = useState<WizardStepId | null>(null);
  const [hasBackup, setHasBackup] = useState(false);
  const [foldersLine, setFoldersLine] = useState<string | null>(null);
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

  useEffect(() => {
    if (openedOn === null || useAppStore.getState().currentWorkspaceId === openedOn) {
      return;
    }
    void setCurrentWorkspace({ id: openedOn }).catch((error: unknown) =>
      setWorkspaceError(formatError(error)),
    );
  }, [openedOn, setCurrentWorkspace]);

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
    const dropMade = async (): Promise<void> => {
      if (!(await hasWorkspaceSessions({ workspaceId: madeHere }))) {
        await disconnectWorkspace(madeHere);
      }
    };
    await dropMade().catch((error: unknown) =>
      reportError({
        recovery: CHECK_STATE,
        title: 'The workspace you changed is still in the list',
        error,
        severity: 'warning',
      }),
    );
  };

  const openWorkspace = async ({ workspaceId: opened }: CreatedParams): Promise<void> => {
    if (agentId !== null) {
      await saveDefaultAgent({ providerId: agentId });
    }
    await setCurrentWorkspace({ id: opened });
    if (agentId !== null) {
      await fillWorkspaceAgent({ workspaceId: opened, providerId: agentId });
    }
  };

  const onCreated = async ({ workspaceId: created }: CreatedParams): Promise<void> => {
    setIsBusy(true);
    setWorkspaceError(null);
    try {
      await openWorkspace({ workspaceId: created });
      carryTask({ from: workspaceId, to: created });
      if (created !== workspaceId) {
        await dropReplaced();
        setMadeHere(created);
        setFoldersLine(null);
      }
      setWorkspaceId(created);
      setChanging(null);
    } catch (error) {
      setWorkspaceError(formatError(error));
    } finally {
      setIsBusy(false);
    }
  };

  const openBackup = async (): Promise<void> => {
    await chooseBackup().catch((error: unknown) => throwUntold({ error }));
    setHasBackup(useAppStore.getState().backupImportPreview !== null);
  };

  const closeBackup = ({ result }: BackupParams): void => {
    setHasBackup(false);
    setFoldersLine(result === null ? null : importedFoldersLineOf({ result }));
    if (workspaceId !== null) {
      return;
    }
    const { workspaces, projects } = useAppStore.getState();
    const back = setupWorkspaceOf({ workspaces, projects, currentId: null });
    if (back === null) {
      return;
    }
    void openWorkspace({ workspaceId: back.id }).then(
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
      onKeyDown={(event) => pressPrimary({ event, container: containerRef.current })}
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
                  emptyWorkspaceId={hasWorkspace ? null : workspaceId}
                  replacedWorkspaceId={madeHere}
                  foldersLine={foldersLine}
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
                  {comingFromLine()}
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
