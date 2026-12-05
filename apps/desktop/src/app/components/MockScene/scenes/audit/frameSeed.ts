import { useAppStore } from '../../../../../store';
import { SETTING_REPO_CHECK_MINUTES } from '../../../../../features/settings/settings';
import { seedBoardScene } from '../BoardScene';
import { NOW, SESSION, seedWorkflowScene } from '../workflowSeed';
import { seedShellChrome } from '../shellChrome';
import { studioOnlyNavigate } from '../studioOnlyNavigate';

export type FrameContext = 'board' | 'session' | 'rail' | 'empty';

const noop = () => undefined;

export const seedFrameChromeStubs = (): void => {
  useAppStore.setState((state) => ({
    settings: { ...state.settings, [SETTING_REPO_CHECK_MINUTES]: '0' },
    notifications: [],
    notificationsLoading: false,
    loadNotifications: async () => undefined,
    markNotificationsRead: async () => undefined,
    loadBrowserWorkspaceTabs: async () => undefined,
    loadBrowserSessionTabs: async () => undefined,
    scriptRuns: {},
    projectScripts: {},
    navigate: studioOnlyNavigate(),
  }));
};

type SeedParams = {
  readonly context: FrameContext;
};

export const seedFrame = ({ context }: SeedParams): void => {
  if (context === 'session' || context === 'rail') {
    seedWorkflowScene();
    seedShellChrome({
      session: SESSION,
      siblings: [],
      branches: {},
      telemetryAt: NOW,
      lens: 'workflows',
    });
    useAppStore.setState({ activeLens: {} });
    return;
  }
  seedBoardScene();
  seedFrameChromeStubs();
  if (context === 'empty') {
    useAppStore.setState({ workspaces: [], currentWorkspaceId: null, currentSessionId: null });
  }
};

const FRAME_CONTEXTS: ReadonlyArray<FrameContext> = ['board', 'session', 'rail', 'empty'];

type ContextParams = {
  readonly value: string | null;
};

export const frameContextOf = ({ value }: ContextParams): FrameContext =>
  FRAME_CONTEXTS.find((context) => context === value) ?? 'board';
