// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';

const { state } = vi.hoisted(() => {
  const session = { id: 'session-1', workspaceId: 'workspace-1' };
  return {
    state: {
      githubWorkspaceStatus: { 'workspace-1': null },
      refreshGithubConnection: vi.fn(async () => undefined),
      hydrate: vi.fn(async () => undefined),
      checkForUpdates: vi.fn(async () => undefined),
      hydrated: true,
      isShellReady: true,
      bootPhase: 'ready' as const,
      error: null,
      workspaceIntegrations: {},
      workspaces: [
        { id: 'workspace-1', name: 'Workspace', rootPath: '/repo', kind: 'repo' as const },
      ],
      sessions: [session],
      sessionProjectMounts: {},
      sessionActiveProject: {},
      askThreads: {},
      askStreams: {},
      sessionBranches: {} as Record<string, string>,
      openWorkspace: vi.fn(),
      currentWorkspaceId: 'workspace-1' as string | null,
      limitStops: {},
      limitStopsWorkspaceId: null,
      isLimitReadDue: false,
      authResults: null,
      startDueLimitStops: vi.fn(async () => undefined),
      windowPresence: {},
      heldAnswers: [],
      currentSessionId: 'session-1' as string | null,
      activeLens: {} as Record<string, string | null>,
      selectedAgentId: {} as Record<string, string | null>,
      appStudio: null,
      amendStudio: vi.fn(),
      closeStudio: vi.fn(),
      sessionWorktrees: {},
      providers: [] as ReadonlyArray<{ connection: string }>,
      settings: {} as Record<string, string | undefined>,
      loadSetting: vi.fn(async () => null),
    },
  };
});

const deleteConfirmCalls: Array<{ sessionId: string }> = [];
const archiveCalls: Array<{ sessionId: string }> = [];

vi.mock('../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

vi.mock('@goodboy/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@goodboy/ui')>()),
  AppShell: () => null,
}));
vi.mock('../features/palette/components/PaletteOverlay', () => ({ PaletteOverlay: () => null }));
vi.mock('../app/components/BootSplash', () => ({
  BootSplash: () => null,
}));
vi.mock('../app/components/KeepAliveWorkSurface', () => ({ KeepAliveWorkSurface: () => null }));
vi.mock('../app/components/AppTopBar', () => ({ AppTopBar: () => null }));
vi.mock('../features/workspace/components/FolderGitWatch', () => ({ FolderGitWatch: () => null }));
vi.mock('../features/workspace/components/StageBoard', () => ({ StageBoard: () => null }));
vi.mock('../features/session/components/DeleteSessionConfirm', () => ({
  DeleteSessionConfirm: ({ session, isOpen }: { session: { id: string }; isOpen?: boolean }) => {
    if (isOpen !== true) {
      return null;
    }
    deleteConfirmCalls.push({ sessionId: session.id });
    return <div data-testid="delete-confirm">{session.id}</div>;
  },
}));
const deleteGate = vi.hoisted(() => ({ canDelete: true }));

vi.mock('../features/session/canDeleteSession', () => ({
  canDeleteSession: () => deleteGate.canDelete,
}));
vi.mock('../features/session/hooks/useSessionArchive', () => ({
  useSessionArchive: () => ({
    archive: async ({ sessions }: { sessions: ReadonlyArray<{ id: string }> }) => {
      for (const session of sessions) {
        archiveCalls.push({ sessionId: session.id });
      }
    },
    restore: async () => undefined,
  }),
}));
vi.mock('../features/session/components/SessionArchiveBridge', () => ({
  SessionArchiveBridge: () => null,
}));
vi.mock('../features/settings/components/SettingsStudio', () => ({ SettingsStudio: () => null }));
vi.mock('../app/components/HelpStudio', () => ({ HelpStudio: () => null }));
vi.mock('../shared/components/Toast', () => ({
  ToastProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('../features/notifications/components/NotificationToastBridge', () => ({
  NotificationToastBridge: () => null,
}));
vi.mock('../app/components/NeedsYouAnnouncementBridge', () => ({
  NeedsYouAnnouncementBridge: () => null,
}));
vi.mock('../features/notifications/components/AwayAlertsBridge', () => ({
  AwayAlertsBridge: () => null,
}));
vi.mock('../features/workspace/hooks/useWindowPresence', () => ({ useWindowPresence: vi.fn() }));
vi.mock('../features/workspace/components/WorkspaceLinkStudio', () => ({
  WorkspaceLinkStudio: () => null,
}));
vi.mock('../features/workspace/components/WorkspaceLauncher', () => ({
  WorkspaceLauncher: () => null,
}));
vi.mock('../features/workspace/components/WorkspaceSwitcher', () => ({
  WorkspaceSwitcher: () => null,
}));
vi.mock('../features/workspace/window', () => ({
  isMainWindow: () => true,
  currentWindowLabel: () => 'main',
  onWindowClose: async () => () => undefined,
}));
vi.mock('../features/integrations/github/github', () => ({ ghCommitDiff: vi.fn() }));
vi.mock('../features/worktree/worktree', () => ({
  worktreeDiffCommit: vi.fn(),
  worktreeCommitRange: vi.fn(),
  worktreeDiffRange: vi.fn(),
  worktreeRemoteHead: vi.fn(),
  worktreeSnapshot: vi.fn(),
  worktreeStatus: vi.fn(),
}));
vi.mock('../features/onboarding/OnboardingWizard', () => ({ OnboardingWizard: () => null }));
vi.mock('../features/mail/components/MailBridge', () => ({ MailBridge: () => null }));
vi.mock('../features/voice/components/VoiceControlBridge', () => ({
  VoiceControlBridge: () => null,
}));
vi.mock('../features/voice/components/VoiceCard/VoiceCardHost', () => ({
  VoiceCardHost: () => null,
}));
vi.mock('../features/companion/commandExecutor', () => ({
  listenBridgeCommands: vi.fn(async () => () => undefined),
}));
vi.mock('../features/onboarding/onboardingSettings', () => ({ markStepComplete: vi.fn() }));
vi.mock('../shared/lib/zoom', () => ({
  applyStoredZoom: vi.fn(async () => undefined),
  zoomIn: vi.fn(async () => undefined),
  zoomOut: vi.fn(async () => undefined),
  zoomReset: vi.fn(async () => undefined),
}));
vi.mock('../shared/hooks/useProviderRefreshOnFocus', () => ({
  useProviderRefreshOnFocus: vi.fn(),
}));
vi.mock('../features/workspace/hooks/useSessionPinsSync', () => ({
  useSessionPinsSync: vi.fn(),
}));
vi.mock('../features/workspace/hooks/useWindowDockGrid', () => ({
  useWindowDockGrid: vi.fn(),
}));
vi.mock('../shared/hooks/useCommitLinkInterceptor', () => ({
  useCommitLinkInterceptor: () => ({ commitDiff: null, setCommitDiff: vi.fn() }),
}));
vi.mock('../store', () => {
  const useAppStore = Object.assign(
    vi.fn((selector: (store: typeof state) => unknown) => selector(state)),
    { getState: () => state, subscribe: () => () => undefined },
  );
  return {
    EMPTY_ARRAY: [],
    useAppStore,
    useCurrentSession: () => state.sessions.find((s) => s.id === state.currentSessionId) ?? null,
    useCurrentWorkspace: () => state.workspaces[0],
    useSessionById: (sessionId: string | null) =>
      state.sessions.find((session) => session.id === sessionId) ?? null,
    useSessions: () => state.sessions,
    useSessionOrder: () => ({ order: state.sessions.map((session) => session.id) }),
    useWorkspaces: () => state.workspaces,
  };
});
vi.mock('../store/runtime/auto/startAutoRuntime', () => ({
  startAutoRuntime: vi.fn(async () => () => undefined),
}));
vi.mock('../features/integrations/github/hooks/useGithubPolling', () => ({
  useGithubPolling: vi.fn(),
}));
vi.mock('../features/monitoring/hooks/useMonitoringSignalRefresh', () => ({
  useMonitoringSignalRefresh: vi.fn(),
}));
vi.mock('../features/updater/hooks/useUpdaterPolling', () => ({ useUpdaterPolling: vi.fn() }));
vi.mock('../features/artifacts/hooks/useArtifactMirror', () => ({ useArtifactMirror: vi.fn() }));
vi.mock('../features/integrations/slack/hooks/useSlackDraftCheck', () => ({
  useSlackDraftCheck: vi.fn(),
}));

import { App } from '../App';
import { ARCHIVE_REQUEST_EVENT } from '../features/session/archiveRequest';

const pressCombo = (code: string): void => {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code, metaKey: true, shiftKey: true, bubbles: true }),
    );
  });
};

const openArchive = (): void => pressCombo('KeyA');
const openDelete = (): void => pressCombo('Backspace');

beforeEach(() => {
  state.currentSessionId = 'session-1';
  deleteConfirmCalls.length = 0;
  archiveCalls.length = 0;
});

afterEach(() => {
  cleanup();
  state.sessions = state.sessions.slice(0, 1);
});

describe('archive/delete session shortcuts', () => {
  it('leaves the archive shortcut to its own bridge: no delete confirm opens', () => {
    const { container } = render(<App />);

    openArchive();

    expect(container.querySelector('[data-testid="delete-confirm"]')).toBeNull();
    expect(deleteConfirmCalls).toEqual([]);
  });

  it('opens the delete confirm, and archives nothing, on the delete shortcut', () => {
    const { container } = render(<App />);

    openDelete();

    expect(container.querySelector('[data-testid="delete-confirm"]')).not.toBeNull();
    expect(deleteConfirmCalls).toEqual([{ sessionId: 'session-1' }]);
    expect(archiveCalls).toEqual([]);
  });

  it('no longer listens for the removed open-session events', () => {
    const addSpy = vi.spyOn(window, 'addEventListener');

    render(<App />);

    const openEventAdds = addSpy.mock.calls.filter(
      (call) =>
        call[0] === 'goodboy:open-archive-session' || call[0] === 'goodboy:open-delete-session',
    );
    expect(openEventAdds).toEqual([]);

    addSpy.mockRestore();
  });

  it('offers Archive in place of the confirm on a session that has work in it', () => {
    deleteGate.canDelete = false;
    const asked: Array<unknown> = [];
    const onAsk = (event: Event) => asked.push(event instanceof CustomEvent ? event.detail : null);
    window.addEventListener(ARCHIVE_REQUEST_EVENT, onAsk);
    const { container } = render(<App />);

    openDelete();

    window.removeEventListener(ARCHIVE_REQUEST_EVENT, onAsk);
    deleteGate.canDelete = true;
    expect(container.querySelector('[data-testid="delete-confirm"]')).toBeNull();
    expect(asked).toEqual([{ sessionId: 'session-1', isOffer: true }]);
  });

  it('dismisses the armed delete confirm on Escape', () => {
    const { container } = render(<App />);

    openDelete();
    expect(container.querySelector('[data-testid="delete-confirm"]')).not.toBeNull();

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
      );
    });

    expect(container.querySelector('[data-testid="delete-confirm"]')).toBeNull();
  });
});

describe('shortcut target session', () => {
  it('targets the session the user is currently in', () => {
    state.sessions.push({ id: 'session-2', workspaceId: 'workspace-1' });
    state.currentSessionId = 'session-2';
    const { container } = render(<App />);

    openDelete();

    expect(container.querySelector('[data-testid="delete-confirm"]')).not.toBeNull();
    expect(deleteConfirmCalls).toEqual([{ sessionId: 'session-2' }]);
  });

  it('does nothing when there is no current session', () => {
    state.currentSessionId = null;
    const { container } = render(<App />);

    openDelete();
    openArchive();

    expect(container.querySelector('[data-testid="delete-confirm"]')).toBeNull();
    expect(deleteConfirmCalls).toEqual([]);
    expect(archiveCalls).toEqual([]);
  });
});
