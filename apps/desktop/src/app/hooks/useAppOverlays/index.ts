import { createElement, useCallback, useEffect, useState, type ReactNode } from 'react';
import { useEscapeLayer } from '@goodboy/ui';
import type { Session, SessionId, Workspace } from '@goodboy/types';
import type { SettingsScopeChange } from '../../../features/settings/settingsFocus';
import type { ImpactScope } from '../../../features/impact/lib';
import type { ChangelogScreen } from '../../../features/changelog/changelogScreens';
import { resolveChangelogScreenOverlay } from '../../../features/changelog/resolveChangelogScreenOverlay';
import {
  useAppStore,
  useSessionById,
  type InboxStudioFocus,
  type StudioPlace,
} from '../../../store';
import { canDeleteSession } from '../../../features/session/canDeleteSession';
import { requestArchive } from '../../../features/session/archiveRequest';
import { openDestination } from '../../../shared/navigation/openDestination';
import { AppOverlayRouter } from '../../components/AppOverlayRouter';
import { AppStudio } from '../../components/AppOverlayRouter/AppStudio';
import type { OpenPaletteParams, PaletteRequest } from '../../../features/palette/paletteModeTypes';
import { paletteDetailOf } from '../../../features/palette/paletteDetailOf';
import { OPEN_COMMAND_PALETTE_EVENT } from '../../../features/onboarding/openCommandPaletteEvent';
import { useOpenLinkEvent } from '../../../features/open/hooks/useOpenLinkEvent';
import { stagePlaceOfStudio } from '../../../store/slices/shellStage/stagePlaceOfStudio';
import { useCommitDiff } from '../useCommitDiff';
import { useSessionSurfaceEvents } from '../useSessionSurfaceEvents';

type Params = {
  readonly currentSession: Session | null;
  readonly currentWorkspace: Workspace | null;
  readonly workspaceProjectRoot: string | null;
  readonly isWorkspaceLauncherBranch: boolean;
};

type OpenParams = {
  readonly overlay: StudioPlace;
};

export const useAppOverlays = ({
  currentSession,
  currentWorkspace,
  workspaceProjectRoot,
  isWorkspaceLauncherBranch,
}: Params) => {
  const overlay = useAppStore((state) => state.appStudio);
  const navigate = useAppStore((state) => state.navigate);
  const amendStudio = useAppStore((state) => state.amendStudio);
  const closeStudio = useAppStore((state) => state.closeStudio);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteSessionId, setDeleteSessionId] = useState<SessionId | null>(null);
  const deleteTargetSession = useSessionById(deleteSessionId);
  const [palette, setPalette] = useState<PaletteRequest | null>(null);
  useCommitDiff();
  useOpenLinkEvent();

  const open = useCallback(
    ({ overlay: next }: OpenParams) => navigate({ studio: next }),
    [navigate],
  );
  const goTo = useCallback(
    ({ overlay: next }: OpenParams) => navigate({ studio: next, mode: 'replace' }),
    [navigate],
  );
  const close = useCallback(() => closeStudio(), [closeStudio]);

  const openPalette = useCallback(({ mode = 'commands', query = '' }: OpenPaletteParams = {}) => {
    setPalette((current) =>
      current === null || query !== '' ? { mode, query } : { ...current, mode },
    );
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    window.addEventListener(
      OPEN_COMMAND_PALETTE_EVENT,
      (event) => openPalette(paletteDetailOf({ event })),
      { signal: controller.signal },
    );
    return () => controller.abort();
  }, [openPalette]);
  useSessionSurfaceEvents({ close, currentWorkspace });

  const dismissDelete = useCallback(() => setDeleteOpen(false), []);
  useEscapeLayer(dismissDelete, deleteOpen);

  const openAddWorkspace = useCallback(() => open({ overlay: { kind: 'addWorkspace' } }), [open]);

  const openSettings = useCallback(() => {
    goTo({
      overlay: { kind: 'settings', focus: { scope: 'home' } },
    });
  }, [goTo]);

  const openChangelog = useCallback(() => goTo({ overlay: { kind: 'changelog' } }), [goTo]);

  const onOpenChangelogScreen = useCallback(
    ({ screen }: { readonly screen: ChangelogScreen }) =>
      open({ overlay: resolveChangelogScreenOverlay({ screen }) }),
    [open],
  );

  const openInbox = useCallback(() => openDestination({ id: 'inbox' }), []);

  const openChat = useCallback(() => openDestination({ id: 'chat' }), []);

  const openNewChat = useCallback(() => goTo({ overlay: { kind: 'chat', chatId: null } }), [goTo]);

  const openConnections = useCallback(() => openDestination({ id: 'connections' }), []);

  const openShortcutHelp = useCallback(
    () => goTo({ overlay: { kind: 'settings', focus: { scope: 'app', section: 'shortcuts' } } }),
    [goTo],
  );

  const changeSettingsScope = useCallback(
    ({ scope, section }: SettingsScopeChange) =>
      amendStudio({
        studio: {
          kind: 'settings',
          focus: { scope, ...(section !== undefined && { section }) },
        },
      }),
    [amendStudio],
  );

  const changeInboxFocus = useCallback(
    (focus: InboxStudioFocus) => amendStudio({ studio: { kind: 'inbox', focus } }),
    [amendStudio],
  );

  const changeImpactScope = useCallback(
    (scope: ImpactScope) => amendStudio({ studio: { kind: 'impact', scope } }),
    [amendStudio],
  );

  const armDeleteConfirm = useCallback(() => {
    if (currentSession === null) {
      return;
    }
    const sessionId = currentSession.id;
    if (!canDeleteSession({ state: useAppStore.getState(), sessionId })) {
      requestArchive({ sessionId, isOffer: true });
      return;
    }
    setDeleteSessionId(sessionId);
    setDeleteOpen(true);
  }, [currentSession]);

  const closePalette = useCallback(() => setPalette(null), []);

  const closeDeleteConfirm = useCallback(() => {
    setDeleteOpen(false);
    setDeleteSessionId(null);
  }, []);

  const studio: ReactNode =
    isWorkspaceLauncherBranch ||
    overlay === null ||
    stagePlaceOfStudio({ kind: overlay.kind }) !== null
      ? null
      : createElement(AppStudio, {
          overlay,
          close,
          onSettingsScopeChange: changeSettingsScope,
          onInboxFocusChange: changeInboxFocus,
          onImpactScopeChange: changeImpactScope,
          onOpenChangelogScreen,
          currentWorkspace,
          workspaceProjectRoot,
          placement: 'content',
        });

  const layers: ReactNode = createElement(AppOverlayRouter, {
    overlay,
    close,
    onSettingsScopeChange: changeSettingsScope,
    onInboxFocusChange: changeInboxFocus,
    onImpactScopeChange: changeImpactScope,
    onOpenChangelogScreen,
    currentWorkspace,
    isWorkspaceLauncherBranch,
    deleteOpen,
    deleteTargetSession,
    palette,
    closePalette,
    closeDeleteConfirm,
  });

  return {
    armDeleteConfirm,
    openAddWorkspace,
    openChangelog,
    openChat,
    openConnections,
    openInbox,
    openPalette,
    openSettings,
    openShortcutHelp,
    openNewChat,
    studio,
    layers,
  };
};
