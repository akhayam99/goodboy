import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import { DrawerFrame } from '@goodboy/ui';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { eventMatches } from '../../../../shared/keyboard/dispatcher';
import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { isBranchlessSession } from '../../../../shared/utils/isBranchlessSession';
import { useAppStore } from '../../../../store';
import { mountIdOfWorktreeKey } from '../../../../store/slices/terminal/terminalWorktree';
import { dockTerminalsOf } from '../../dockTerminalsOf';
import { useTerminalDockShortcuts } from '../../hooks/useTerminalDockShortcuts';
import { showSelectedTerminal } from '../../showSelectedTerminal';
import { useIsMountRemoved } from '../../hooks/useIsMountRemoved';
import { useTerminalPanel } from '../../hooks/useTerminalPanel';
import { closeDockTerminal } from '../../closeDockTerminal';
import { requestTerminalRename } from '../../requestTerminalRename';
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
  const panel = useTerminalPanel();
  const model = useTerminalStudioModel({
    workspaceId,
    selectedId: panel.hasOwnShell ? shellId : null,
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
    isEnabled: panel.isFocused,
  });
  useShortcut('terminal.newHere', openTerminalHere, !isGone && panel.isFocused);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!eventMatches({ event: event.nativeEvent, entry: SHORTCUTS['terminal.newTab'] })) {
      return;
    }
    event.preventDefault();
    openTerminalHere();
  };

  const isMountRemoved = useIsMountRemoved({ worktreeKey, sessionId });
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
        title={panel.name}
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
        title={panel.name}
        titleContent={<TerminalDockHead />}
        menu={
          <TerminalStripActions
            worktree={worktree}
            tab={selected}
            handoffSessionId={shellSessionId}
            canOpenSession={false}
            isMenuOnly
            split={split}
            verbs={{
              onRestart:
                model.exits.get(selected.id) === undefined
                  ? null
                  : () => model.restartTab(selected),
              onRename: () => requestTerminalRename({ tabId: selected.id }),
              onClose: () =>
                busyIds.has(selected.id)
                  ? closeArm.arm({ id: selected.id })
                  : closeDockTerminal({
                      tab: selected,
                      terminals: dockTerminals,
                      selectedId: selected.id,
                    }),
            }}
          />
        }
        onClose={onClose}
        scroll="self"
      >
        <div onKeyDown={handleKeyDown} className="flex h-full min-h-0 flex-1 flex-col gap-2 pb-2">
          <div data-terminal-body="" className="relative flex min-h-0 flex-1 flex-col px-2">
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
          </div>
          <div data-terminal-foot="" className="flex min-w-0 shrink-0 items-center gap-tight px-2">
            <div className="flex min-w-0 flex-1 items-center">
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
            </div>
            {worktree.path === null ? null : (
              <div data-terminal-run="" className="flex shrink-0 items-center">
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
