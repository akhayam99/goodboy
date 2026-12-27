import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { EmptyLine, useEscapeLayer } from '@goodboy/ui';
import type { Workspace, WorkspaceId } from '@goodboy/types';
import {
  useAppStore,
  useCurrentWorkspace,
  useDisconnectedWorkspaces,
  useWorkspaces,
} from '../../../../store';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { isSubmitChord } from '../../../../shared/keyboard/isSubmitChord';
import { WORKSPACE_DIGIT_IDS } from '../../../../shared/keyboard/registry';
import { filterWorkspaces, sortWorkspacesByRecent } from '../../recent';
import { CurrentWorkspaceRow } from './CurrentWorkspaceRow';
import { DisconnectedWorkspaceRow } from './DisconnectedWorkspaceRow';
import { OtherWorkspaceRow } from './OtherWorkspaceRow';
import { SwitcherSearch, type SwitcherQuery } from './SwitcherSearch';
import { SwitcherFoot } from './SwitcherFoot';
import { SWITCHER_NEW_ID, SWITCHER_SETTINGS_ID } from './switcherActionIds';
import { switcherStatusOf } from './switcherStatusOf';
import { useSwitcherFocus } from './useSwitcherFocus';
import { WorkspaceOpenConfirm } from './WorkspaceOpenConfirm';

type Props = {
  readonly onClose: () => void;
};

type PendingConfirm = {
  readonly id: WorkspaceId;
  readonly title: string;
  readonly running: number;
};

type WorkspaceParams = {
  readonly workspace: Workspace;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

const FIELD_FROM = 7;

export const WorkspaceSwitcher = ({ onClose }: Props) => {
  const workspaces = useWorkspaces();
  const disconnectedWorkspaces = useDisconnectedWorkspaces();
  const currentWorkspace = useCurrentWorkspace();
  const projects = useAppStore((state) => state.projects);
  const openWorkspace = useAppStore((state) => state.openWorkspace);
  const switchWorkspaceHere = useAppStore((state) => state.switchWorkspaceHere);
  const reconnectWorkspaceById = useAppStore((state) => state.reconnectWorkspaceById);
  const loadDisconnectedWorkspaces = useAppStore((state) => state.loadDisconnectedWorkspaces);
  const [query, setQuery] = useState('');
  const [isFieldFocused, setIsFieldFocused] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const pressed = usePressed();

  useEffect(() => {
    void loadDisconnectedWorkspaces();
  }, [loadDisconnectedWorkspaces]);

  const isSearching = query.trim() !== '';
  const others = useMemo(
    () =>
      filterWorkspaces({
        workspaces: sortWorkspacesByRecent(
          workspaces.filter((workspace) => workspace.id !== currentWorkspace?.id),
        ),
        projects,
        query,
      }),
    [workspaces, currentWorkspace, projects, query],
  );
  const disconnected = useMemo(
    () => filterWorkspaces({ workspaces: disconnectedWorkspaces, projects, query }),
    [disconnectedWorkspaces, projects, query],
  );
  const current = isSearching ? null : currentWorkspace;
  const settingsIds = currentWorkspace === null ? [] : [SWITCHER_SETTINGS_ID];
  const rowIds = [
    ...(current === null ? [] : [current.id]),
    ...others.map((workspace) => workspace.id),
    ...disconnected.map((workspace) => workspace.id),
  ];
  const isFieldKept = workspaces.length + disconnectedWorkspaces.length >= FIELD_FROM;
  const isFieldShown = isFieldKept || isSearching || isFieldFocused;
  const { fieldRef, attachField, activeId, setActiveId, focusRow, onNavigationKey } =
    useSwitcherFocus({
      ids: [...rowIds, SWITCHER_NEW_ID, ...settingsIds],
      startId:
        others[0]?.id ??
        disconnected[0]?.id ??
        current?.id ??
        (isSearching ? null : SWITCHER_NEW_ID),
      isFieldShown: isFieldKept,
    });

  const cancelConfirm = (): void => {
    if (pendingConfirm === null) {
      return;
    }
    setPendingConfirm(null);
    focusRow({ id: pendingConfirm.id });
  };
  useEscapeLayer(cancelConfirm, pendingConfirm !== null);

  const search = ({ query: next }: SwitcherQuery): void => {
    setQuery(next);
    setActiveId(null);
  };

  const open = ({ workspace }: WorkspaceParams): void => {
    void pressed.press({
      key: workspace.id,
      task: async () => {
        const result = await openWorkspace({ id: workspace.id, title: workspace.name });
        if (result.kind === 'needs-confirm') {
          setPendingConfirm({ id: workspace.id, title: workspace.name, running: result.running });
          return;
        }
        onClose();
      },
    });
  };

  const openNewWindow = async ({ workspace }: WorkspaceParams): Promise<void> => {
    await openWorkspace({ id: workspace.id, title: workspace.name, target: 'new-window' });
    onClose();
  };

  const reconnect = ({ workspace }: WorkspaceParams): void => {
    void pressed.press({
      key: workspace.id,
      task: async () => reconnectWorkspaceById(workspace.id),
    });
  };

  const picked = others.find((workspace) => workspace.id === activeId);

  const onKeyDown = ({ event }: KeyParams): void => {
    if (
      event.target instanceof Element &&
      event.target.closest('[data-switcher-confirm]') !== null
    ) {
      return;
    }
    if (onNavigationKey({ event })) {
      return;
    }
    if (isSubmitChord(event)) {
      event.preventDefault();
      if (picked !== undefined) {
        void openNewWindow({ workspace: picked });
      }
      return;
    }
    if (event.key !== 'Enter' || event.target !== fieldRef.current) {
      return;
    }
    event.preventDefault();
    if (picked !== undefined) {
      open({ workspace: picked });
    }
  };

  return (
    <div className="contents" onKeyDown={(event) => onKeyDown({ event })}>
      <SwitcherSearch
        attachField={attachField}
        query={query}
        isShown={isFieldShown}
        onSearch={search}
        onFocusChange={setIsFieldFocused}
      />
      <div className="flex min-w-0 flex-col gap-0.5 p-1">
        <p role="status" className="sr-only">
          {isSearching
            ? switcherStatusOf({
                count: others.length + disconnected.length,
                firstName: picked?.name ?? null,
              })
            : ''}
        </p>
        {isSearching && rowIds.length === 0 ? (
          <EmptyLine>No other workspaces match</EmptyLine>
        ) : (
          <ul aria-label="Workspaces" className="flex min-w-0 flex-col gap-0.5">
            {current === null ? null : (
              <li className="min-w-0">
                <CurrentWorkspaceRow
                  workspace={current}
                  isActive={activeId === current.id}
                  onFocus={() => setActiveId(current.id)}
                  onSelect={onClose}
                />
              </li>
            )}
            {others.map((workspace, index) => (
              <li key={workspace.id} className="flex min-w-0 flex-col gap-1">
                <OtherWorkspaceRow
                  workspace={workspace}
                  isActive={activeId === workspace.id}
                  digitShortcut={isSearching ? null : (WORKSPACE_DIGIT_IDS[index] ?? null)}
                  onFocus={() => setActiveId(workspace.id)}
                  onOpen={() => open({ workspace })}
                  onOpenNewWindow={() => void openNewWindow({ workspace })}
                />
                {pendingConfirm?.id === workspace.id ? (
                  <WorkspaceOpenConfirm
                    targetName={workspace.name}
                    currentName={currentWorkspace?.name ?? 'this workspace'}
                    running={pendingConfirm.running}
                    onOpenNewWindow={() => openNewWindow({ workspace })}
                    onStopAndOpenHere={() =>
                      void switchWorkspaceHere({
                        id: pendingConfirm.id,
                        title: pendingConfirm.title,
                      }).then(onClose)
                    }
                    onCancel={cancelConfirm}
                  />
                ) : null}
              </li>
            ))}
            {disconnected.map((workspace) => (
              <li key={workspace.id} className="min-w-0">
                <DisconnectedWorkspaceRow
                  workspace={workspace}
                  isActive={activeId === workspace.id}
                  isReconnecting={pressed.pressedKey === workspace.id}
                  onFocus={() => setActiveId(workspace.id)}
                  onReconnect={() => reconnect({ workspace })}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      <SwitcherFoot
        activeId={activeId}
        hasWorkspace={currentWorkspace !== null}
        onFocusRow={({ id }) => setActiveId(id)}
        onLeave={onClose}
      />
    </div>
  );
};
