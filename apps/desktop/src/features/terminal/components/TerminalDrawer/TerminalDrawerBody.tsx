import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useContext, useEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import { DockCellContext, DrawerFrame, cn } from '@goodboy/ui';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { terminalPanelKeyFrom } from '../../../../store/slices/drawer/terminalPanels/terminalPanelEntryOf';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { eventMatches } from '../../../../shared/keyboard/dispatcher';
import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { isBranchlessSession } from '../../../../shared/utils/isBranchlessSession';
import { useAppStore } from '../../../../store';
import {
  mountIdOfWorktreeKey,
  sessionIdOfWorktreeKey,
} from '../../../../store/slices/terminal/terminalWorktree';
import { dockTerminalsOf } from '../../dockTerminalsOf';
import { useTerminalDockShortcuts } from '../../hooks/useTerminalDockShortcuts';
import { showSelectedTerminal } from '../../showSelectedTerminal';
import { useTerminalSplit } from '../../hooks/useTerminalSplit';
import { useTerminalRunWatch } from '../../hooks/useTerminalRunWatch';
import { useTerminalStudioModel } from '../../hooks/useTerminalStudioModel';
import { openSessionFolderTerminal } from '../../openSessionFolderTerminal';
import { openTerminalTarget } from '../../openTerminalTarget';
import { openTerminalHere } from '../../openTerminalHere';
import { elsewhereNoteOf, elsewhereShellsOf } from '../../elsewhereShellsOf';
import { pickElsewhereShell } from '../../pickElsewhereShell';
import type { TerminalTarget } from '../../terminalTargets';
import { allWorktrees } from '../../terminalWorktrees';
import { TerminalPane } from '../TerminalStudio/TerminalPane';
import { TerminalRunMenu } from '../TerminalRunMenu';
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
  readonly focusSessionId: SessionId | null;
  readonly worktreeKey: string;
  readonly shellId: TerminalTabId;
  readonly onClose: () => void;
};

export const TerminalDrawerBody = ({
  workspaceId,
  sessionId,
  focusSessionId,
  worktreeKey,
  shellId,
  onClose,
}: Props) => {
  const cellKey = useContext(DockCellContext);
  const isExtraPanel =
    cellKey !== null && cellKey !== 'terminal' && terminalPanelKeyFrom({ key: cellKey }) !== null;
  const isFocusedPanel = useAppStore(
    (state) => (state.terminalPanelView?.focused ?? 'terminal') === (cellKey ?? 'terminal'),
  );
  const model = useTerminalStudioModel({
    workspaceId,
    selectedId: isExtraPanel ? shellId : null,
    selectedWorktreeKey: worktreeKey,
    focusSessionId,
    onSelect: showSelectedTerminal,
  });
  const canPickSessionFolder = useAppStore(
    (state) =>
      focusSessionId !== null &&
      isBranchlessSession({ branch: state.sessionBranches[focusSessionId] }),
  );
  const reportError = useAppStore((state) => state.reportError);
  useTerminalRunWatch();
  const { worktree, selected, groups, busyIds, targets } = model;
  const shellSessionId = worktree?.sessionId ?? sessionId;
  const isShellBranchless = useAppStore(
    (state) =>
      shellSessionId !== null &&
      isBranchlessSession({ branch: state.sessionBranches[shellSessionId] }),
  );
  const tracks = useWorktreeTabs({ sessionId: shellSessionId, isBranchless: isShellBranchless });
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
  const elsewhere = useMemo(
    () => elsewhereShellsOf({ groups, sessionId: focusSessionId }),
    [groups, focusSessionId],
  );
  const elsewhereNote = elsewhereNoteOf({ shells: elsewhere });
  const isGone = worktree === null || worktree.key !== worktreeKey || selected === null;

  const closeArm = useTerminalCloseArm();
  const dockTerminals = useMemo(() => dockTerminalsOf({ groups }), [groups]);
  const split = useTerminalSplit({ tab: selected, terminals: dockTerminals });
  useTerminalDockShortcuts({
    terminals: dockTerminals,
    selectedId: selected?.id ?? null,
    busyIds,
    onSelect: model.selectTab,
    onArm: closeArm.arm,
    isEnabled: isFocusedPanel,
  });
  useShortcut('terminal.newHere', openTerminalHere, !isGone && isFocusedPanel);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!eventMatches({ event: event.nativeEvent, entry: SHORTCUTS['terminal.newTab'] })) {
      return;
    }
    event.preventDefault();
    openTerminalHere();
  };

  const isMountRemoved = useAppStore((state) => {
    const mountId = mountIdOfWorktreeKey({ key: worktreeKey });
    const ownerId = sessionIdOfWorktreeKey({ key: worktreeKey }) ?? sessionId;
    if (mountId === null || ownerId === null) {
      return false;
    }
    return !(state.sessionProjectMounts[ownerId] ?? []).some((mount) => mount.mountId === mountId);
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

  const pickTarget = (target: TerminalTarget) =>
    openTerminalTarget({ workspaceId, focusSessionId, target });

  const shownMountId = mountIdOfWorktreeKey({ key: worktree.key });
  const selectedMountId = tracks.tabs.find((tab) => tab.mountId === shownMountId)?.mountId ?? null;

  const pickSessionFolder = () => {
    if (focusSessionId === null) {
      return;
    }
    void openSessionFolderTerminal({ sessionId: focusSessionId }).catch((error: unknown) =>
      reportError({
        recovery: CHECK_STATE,
        title: "Couldn't open the terminal",
        error,
        sessionId: focusSessionId,
      }),
    );
  };

  return (
    <TerminalCloseArmContext.Provider value={closeArm}>
      <DrawerFrame
        isDock
        title="Terminal"
        titleContent={<TerminalDockHead />}
        action={
          <TerminalScopePicker
            worktree={worktree}
            targets={targets}
            isShellBranchless={isShellBranchless}
            canPickSessionFolder={canPickSessionFolder}
            busyPaths={busyPaths}
            elsewhere={elsewhere}
            elsewhereNote={elsewhereNote}
            onPickTarget={pickTarget}
            onPickSessionFolder={pickSessionFolder}
            onPickElsewhere={(shell) => pickElsewhereShell({ shell })}
          />
        }
        menu={
          <TerminalStripActions
            worktree={worktree}
            tab={selected}
            handoffSessionId={shellSessionId}
            canOpenSession={false}
            isMenuOnly
            split={split}
          />
        }
        onClose={onClose}
        scroll="self"
      >
        <div onKeyDown={handleKeyDown} className="flex h-full min-h-0 flex-1 flex-col gap-2 pb-2">
          <div
            data-terminal-body=""
            className={cn(
              'relative flex min-h-0 flex-1 flex-col px-2',
              worktree.path === null ? null : 'pb-section',
            )}
          >
            <TerminalPane
              key={selected.id}
              tab={selected}
              isActive
              sessionId={shellSessionId}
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
            {worktree.path === null ? null : (
              <div
                data-terminal-run=""
                className="absolute bottom-tight right-default z-20 flex items-center"
              >
                <TerminalRunMenu
                  sessionId={shellSessionId}
                  workspaceId={workspaceId}
                  worktreePath={worktree.path}
                  projectName={worktree.projectName}
                />
              </div>
            )}
          </div>
        </div>
      </DrawerFrame>
    </TerminalCloseArmContext.Provider>
  );
};
