import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import { DrawerFrame } from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { eventMatches } from '../../../../shared/keyboard/dispatcher';
import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { isBranchlessSession } from '../../../../shared/utils/isBranchlessSession';
import { useAppStore } from '../../../../store';
import { workspaceTerminalOwner } from '../../../../store/slices/terminal/terminalOwner';
import { mountIdOfWorktreeKey } from '../../../../store/slices/terminal/terminalWorktree';
import { dockTerminalsOf } from '../../dockTerminalsOf';
import { useTerminalDockShortcuts } from '../../hooks/useTerminalDockShortcuts';
import { showSelectedTerminal } from '../../showSelectedTerminal';
import { useTerminalRunWatch } from '../../hooks/useTerminalRunWatch';
import { useTerminalStudioModel } from '../../hooks/useTerminalStudioModel';
import { openSessionFolderTerminal } from '../../openSessionFolderTerminal';
import { openSessionTerminal } from '../../openSessionTerminal';
import { openTerminalHere } from '../../openTerminalHere';
import { openTerminalOnPage } from '../../openTerminalOnPage';
import { moveTerminalPlace } from '../../moveTerminalPlace';
import { dockPlaceMoveOf } from '../../../../store/slices/drawer/dockPlaceMoveOf';
import { elsewhereNoteOf, elsewhereShellsOf } from '../../elsewhereShellsOf';
import { openWorkspaceTerminalAt } from '../../openWorkspaceTerminalAt';
import { pickElsewhereShell } from '../../pickElsewhereShell';
import type { TerminalTarget } from '../../terminalTargets';
import { allWorktrees } from '../../terminalWorktrees';
import { TerminalPane } from '../TerminalStudio/TerminalPane';
import { TerminalRunMenu } from '../TerminalStudio/TerminalRunMenu';
import { TerminalStripActions } from '../TerminalStudio/TerminalStripActions';
import { TerminalDockHead } from '../TerminalDock/TerminalDockHead';
import { TerminalCloseArmContext } from '../TerminalDock/terminalCloseArmContext';
import { useTerminalCloseArm } from '../TerminalDock/useTerminalCloseArm';
import { TerminalCommandSuggestion } from './TerminalCommandSuggestion';
import { TerminalScopePicker } from './TerminalScopePicker';
import { useWorktreeTabs } from './useWorktreeTabs';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
  readonly worktreeKey: string;
  readonly onClose: () => void;
};

export const TerminalDrawerBody = ({ workspaceId, sessionId, worktreeKey, onClose }: Props) => {
  const model = useTerminalStudioModel({
    workspaceId,
    selectedId: null,
    selectedWorktreeKey: worktreeKey,
    focusSessionId: sessionId,
    scope: 'session',
    onSelect: showSelectedTerminal,
  });
  const isBranchless = useAppStore(
    (state) =>
      sessionId !== null && isBranchlessSession({ branch: state.sessionBranches[sessionId] }),
  );
  const reportError = useAppStore((state) => state.reportError);
  const placeTo = useAppStore(
    (state) => dockPlaceMoveOf({ grid: state.drawerGrid, kind: 'terminal' })?.to ?? null,
  );
  useTerminalRunWatch();
  const tracks = useWorktreeTabs({ sessionId, isBranchless });
  const { worktree, selected, groups, busyIds, targets } = model;
  const busyPaths = useMemo(
    () =>
      new Set(
        allWorktrees({ groups }).flatMap((candidate) =>
          candidate.path !== null && candidate.tabs.some((tab) => busyIds.has(tab.id))
            ? [candidate.path]
            : [],
        ),
      ),
    [groups, busyIds],
  );
  const elsewhere = useMemo(() => elsewhereShellsOf({ groups, sessionId }), [groups, sessionId]);
  const elsewhereNote = elsewhereNoteOf({ shells: elsewhere });
  const isGone = worktree === null || worktree.key !== worktreeKey || selected === null;

  const closeArm = useTerminalCloseArm();
  const dockTerminals = useMemo(() => dockTerminalsOf({ groups }), [groups]);
  useTerminalDockShortcuts({
    terminals: dockTerminals,
    selectedId: selected?.id ?? null,
    busyIds,
    onSelect: model.selectTab,
    onArm: closeArm.arm,
  });
  useShortcut('terminal.newHere', openTerminalHere, !isGone);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!eventMatches({ event: event.nativeEvent, entry: SHORTCUTS['terminal.newTab'] })) {
      return;
    }
    event.preventDefault();
    openTerminalHere();
  };

  const isMountRemoved = useAppStore((state) => {
    const mountId = mountIdOfWorktreeKey({ key: worktreeKey });
    if (mountId === null || sessionId === null) {
      return false;
    }
    return !(state.sessionProjectMounts[sessionId] ?? []).some(
      (mount) => mount.mountId === mountId,
    );
  });
  const wasLive = useRef(false);
  const isRemoved = isGone && wasLive.current && isMountRemoved;
  if (!isGone) {
    wasLive.current = true;
  }

  useEffect(() => {
    if (isGone && !isRemoved) {
      onClose();
    }
  }, [isGone, isRemoved, onClose]);

  if (isRemoved) {
    return (
      <DrawerFrame
        isDock
        title="Terminal"
        icon={CONCEPT_ICONS.terminal}
        onClose={onClose}
        scroll="self"
      >
        <p role="status" className="px-default py-tight text-meta text-muted-foreground">
          The worktree was removed. Its terminals ended.
        </p>
      </DrawerFrame>
    );
  }
  if (isGone) {
    return null;
  }

  const pickTarget = (target: TerminalTarget) => {
    const state = useAppStore.getState();
    const owner = sessionId ?? (target.kind === 'session' ? target.sessionId : null);
    if (owner === null) {
      openWorkspaceTerminalAt({ state, workspaceId, cwd: target.path, isFresh: false });
      return;
    }
    openSessionTerminal({
      state,
      sessionId: owner,
      cwd: target.path,
      ...(target.kind === 'workspace' && { owner: workspaceTerminalOwner({ workspaceId }) }),
    });
  };

  const shownMountId = mountIdOfWorktreeKey({ key: worktree.key });
  const selectedMountId = tracks.tabs.find((tab) => tab.mountId === shownMountId)?.mountId ?? null;

  const pickSessionFolder = () => {
    if (sessionId === null) {
      return;
    }
    void openSessionFolderTerminal({ sessionId }).catch((error: unknown) =>
      reportError({ recovery: CHECK_STATE, title: "Couldn't open the terminal", error, sessionId }),
    );
  };

  return (
    <TerminalCloseArmContext.Provider value={closeArm}>
      <DrawerFrame
        isDock
        title="Terminal"
        titleContent={<TerminalDockHead />}
        action={
          <>
            <TerminalScopePicker
              worktree={worktree}
              targets={targets}
              isBranchless={isBranchless}
              busyPaths={busyPaths}
              elsewhere={elsewhere}
              elsewhereNote={elsewhereNote}
              onPickTarget={pickTarget}
              onPickSessionFolder={pickSessionFolder}
              onPickAll={() => openTerminalOnPage({ terminalId: selected.id, sessionId })}
              onPickElsewhere={(shell) => pickElsewhereShell({ shell })}
            />
            {sessionId === null || worktree.path === null ? null : (
              <TerminalRunMenu
                sessionId={sessionId}
                workspaceId={workspaceId}
                worktreePath={worktree.path}
                projectName={worktree.projectName}
              />
            )}
          </>
        }
        menu={
          <TerminalStripActions
            worktree={worktree}
            tab={selected}
            handoffSessionId={sessionId}
            canOpenSession={false}
            onOpenPage={() => openTerminalOnPage({ terminalId: selected.id, sessionId })}
            {...(placeTo !== null && {
              dockPlace: {
                label: `Move Terminal to the ${placeTo}`,
                onMove: () => void moveTerminalPlace(),
              },
            })}
          />
        }
        onClose={onClose}
        scroll="self"
      >
        <div onKeyDown={handleKeyDown} className="flex h-full min-h-0 flex-1 flex-col gap-2 pb-2">
          <div className="flex min-h-0 flex-1 flex-col px-2">
            <TerminalPane
              key={selected.id}
              tab={selected}
              isActive
              sessionId={sessionId}
              projectName={worktree.projectName}
              branch={worktree.branch}
              lead={
                tracks.session === null || selectedMountId === null ? null : (
                  <TerminalCommandSuggestion
                    session={tracks.session}
                    mountId={selectedMountId}
                    tab={selected}
                    isTabBusy={busyIds.has(selected.id)}
                  />
                )
              }
            />
          </div>
        </div>
      </DrawerFrame>
    </TerminalCloseArmContext.Provider>
  );
};
