// @vitest-environment happy-dom

import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type Workspace, type WorkspaceId } from '@goodboy/types';

vi.mock('../../../store', async () => {
  const { create } = await import('zustand');
  type Studio = { readonly kind: string };
  type MockState = {
    readonly currentWorkspaceId: string | null;
    readonly currentSessionId: string | null;
    readonly appStudio: Studio | null;
    readonly setFocusedArtifactId: () => void;
    readonly openDiffLens: () => void;
    readonly setCurrentWorkspace: (params: { readonly id: string }) => Promise<void>;
    readonly openWorkspace: (params: {
      readonly id: string;
      readonly title: string;
    }) => Promise<{ readonly kind: 'opened' }>;
    readonly workspaces: ReadonlyArray<{ readonly id: string; readonly name: string }>;
    readonly navigate: (params: { readonly studio: Studio }) => void;
    readonly amendStudio: (params: { readonly studio: Studio }) => void;
    readonly closeStudio: () => void;
  };
  const useAppStore = create<MockState>((set) => ({
    currentWorkspaceId: 'ws-1',
    currentSessionId: null,
    appStudio: null,
    workspaces: [],
    setFocusedArtifactId: () => undefined,
    openDiffLens: () => undefined,
    setCurrentWorkspace: async ({ id }) => set({ currentWorkspaceId: id, appStudio: null }),
    openWorkspace: async ({ id }) => {
      set({ currentWorkspaceId: id });
      return { kind: 'opened' };
    },
    navigate: ({ studio }) => set({ appStudio: studio }),
    amendStudio: ({ studio }) =>
      set((state) => (state.appStudio?.kind === studio.kind ? { appStudio: studio } : state)),
    closeStudio: () => set({ appStudio: null }),
  }));
  return { useAppStore, useSessionById: () => null };
});

vi.mock('../../../store/slices/worktrees/resolveSessionRepo', () => ({
  resolveSessionRepo: () => null,
}));
vi.mock('../../../shared/hooks/useCommitLinkInterceptor', () => ({
  useCommitLinkInterceptor: () => ({ commitDiff: null, setCommitDiff: () => undefined }),
}));
vi.mock('../../../features/onboarding/OnboardingWizard', () => ({ OnboardingWizard: () => null }));
vi.mock('../../../features/integrations/github/github', () => ({ ghCommitDiff: vi.fn() }));
vi.mock('../../../features/worktree/worktree', () => ({ worktreeDiffCommit: vi.fn() }));
vi.mock('../../../features/palette/components/PaletteOverlay', () => ({
  PaletteOverlay: () => <div data-testid="studio" data-kind="palette" />,
}));
vi.mock('../../../features/session/components/DeleteSessionConfirm', () => ({
  DeleteSessionConfirm: () => null,
}));
vi.mock('../../../features/workspace/components/WorkspaceLauncher', () => ({
  WorkspaceLauncher: ({
    isCreating,
    onCloseCreate,
  }: {
    readonly isCreating: boolean;
    readonly onCloseCreate: () => void;
  }) => (
    <div data-testid="launcher" data-creating={String(isCreating)}>
      <button type="button" onClick={onCloseCreate}>
        Cancel
      </button>
    </div>
  ),
}));
vi.mock('../../../features/settings/components/SettingsStudio', () => ({
  SettingsStudio: ({ focus }: { focus: { scope: string; section?: string } }) => (
    <div
      data-testid="studio"
      data-kind="settings"
      data-scope={focus.scope}
      data-section={focus.section ?? ''}
    />
  ),
}));
vi.mock('../../components/WorkspacePage', () => ({
  WorkspacePage: ({ tab }: { readonly tab: string | null }) => (
    <div data-testid="studio" data-kind="workspace" data-tab={tab ?? ''} />
  ),
}));
vi.mock('../../components/HelpStudio', () => ({
  HelpStudio: ({ tab }: { readonly tab: string }) => (
    <div data-testid="studio" data-kind={tab === 'guide' ? 'guide' : 'changelog'} />
  ),
}));
vi.mock('../../../features/workspace/components/WorkspaceLinkStudio', () => ({
  WorkspaceLinkStudio: ({ onClose }: { readonly onClose: () => void }) => (
    <div data-testid="studio" data-kind="addWorkspace">
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  ),
}));
vi.mock('../../../features/inbox/components/InboxStudio', () => ({
  InboxStudio: ({ initialProvider }: { initialProvider: string | null }) => (
    <div data-testid="studio" data-kind="inbox" data-provider={initialProvider ?? ''} />
  ),
}));
vi.mock('../../../features/impact/components/ImpactStudio', () => ({
  ImpactStudio: ({ initialScope }: { readonly initialScope?: { readonly kind: string } }) => (
    <div data-testid="studio" data-kind="impact" data-scope={initialScope?.kind ?? ''} />
  ),
}));
vi.mock('../../../features/notifications/components/NotificationsStudio', () => ({
  NotificationsStudio: () => <div data-testid="studio" data-kind="notifications" />,
}));

import { useAppStore } from '../../../store';
import { openChangelogStudio } from '../../../features/changelog/openChangelogStudio';
import { openPairDevice } from '../../../features/companion/openPairDevice';
import { openImpactStudio } from '../../../features/impact/openImpactStudio';
import { openInboxStudio } from '../../../features/inbox/openInboxStudio';
import { StagePlacePage } from '../../components/MainRegion/stage/StagePlacePage';
import { stagePlaceOfStudio } from '../../../store/slices/shellStage/stagePlaceOfStudio';
import { openGuideChapter } from '../../../shared/navigation/openGuideChapter';
import { openSettings } from '../../../features/settings/openSettings';
import { openNewWorkspace } from '../../../features/workspace/openNewWorkspace';
import { openWorkspacePage } from '../../../features/workspace/openWorkspacePage';
import { openWorkflowsPage } from '../../../features/settings/openWorkflowsPage';
import { useAppOverlays } from './index';

type Overlays = ReturnType<typeof useAppOverlays>;

const WORKSPACE_ID = 'ws-1' as WorkspaceId;

const OTHER_WORKSPACE_ID = brandId<WorkspaceId>({ value: 'ws-2' });

const WORKSPACE = { id: WORKSPACE_ID, name: 'Northwind' } as unknown as Workspace;

const handle: { current: Overlays | null } = { current: null };

const Harness = ({ isLauncher = false }: { readonly isLauncher?: boolean }) => {
  const overlays = useAppOverlays({
    currentSession: null,
    currentWorkspace: isLauncher ? null : WORKSPACE,
    workspaceProjectRoot: '/repo',
    isWorkspaceLauncherBranch: isLauncher,
  });
  useEffect(() => {
    handle.current = overlays;
  });
  const placeId = useAppStore((state) =>
    stagePlaceOfStudio({ kind: state.appStudio?.kind ?? null }),
  );
  return (
    <>
      {overlays.studio}
      {placeId === null ? null : (
        <StagePlacePage placeId={placeId} workspaceId={WORKSPACE_ID} isBoxed={false} canLeave />
      )}
      {overlays.layers}
    </>
  );
};

const overlays = (): Overlays => {
  if (handle.current === null) {
    throw new Error('harness not mounted');
  }
  return handle.current;
};

const renderHarness = () => render(<Harness />);

const openStudios = async (): Promise<ReadonlyArray<string>> => {
  await act(async () => undefined);
  return screen.queryAllByTestId('studio').map((node) => node.getAttribute('data-kind') ?? '');
};

const fire = ({ name, detail }: { readonly name: string; readonly detail?: unknown }) =>
  act(() => {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  });

beforeEach(() => {
  useAppStore.setState({
    currentWorkspaceId: WORKSPACE_ID,
    currentSessionId: null,
    appStudio: null,
  });
});

afterEach(() => {
  cleanup();
  handle.current = null;
});

describe('app overlay hook, navigation', () => {
  it('hands the shell a page that covers it, and never a page of the grid', async () => {
    renderHarness();
    expect(overlays().studio).toBeNull();

    act(() => overlays().openInbox());
    expect(await openStudios()).toEqual(['inbox']);
    expect(overlays().studio).toBeNull();

    act(() => openImpactStudio({}));
    expect(await openStudios()).toEqual(['impact']);
    expect(overlays().studio).not.toBeNull();
  });

  it('mounts no frame node while no studio is open', async () => {
    const { container } = renderHarness();
    await act(async () => undefined);

    expect(container.querySelector('[data-studio-frame]')).toBeNull();
  });

  it('closes the studio when the history entry loses it', async () => {
    renderHarness();
    act(() => overlays().openInbox());
    expect(await openStudios()).toEqual(['inbox']);

    act(() => useAppStore.setState({ appStudio: null }));

    expect(await openStudios()).toEqual([]);
  });

  it('keeps the frame and swaps the body when another studio opens', async () => {
    const { container } = renderHarness();
    act(() => openImpactStudio({}));
    await openStudios();
    const frame = container.querySelector('[data-studio-frame]');

    act(() => openWorkspacePage({ section: 'workflows' }));

    expect(await openStudios()).toEqual(['workspace']);
    expect(container.querySelector('[data-studio-frame]')).toBe(frame);
    expect(frame?.getAttribute('data-studio')).toBe('workspace');
  });

  it('changes the settings scope in place', async () => {
    renderHarness();
    act(() => overlays().openSettings());

    await openStudios();

    act(() => overlays().openShortcutHelp());

    expect(await openStudios()).toEqual(['settings']);
    expect(screen.getByTestId('studio').getAttribute('data-section')).toBe('shortcuts');
  });

  it('lands the inbox event on another workspace open', async () => {
    renderHarness();
    act(() => overlays().openSettings());

    act(() => openInboxStudio({ workspaceId: OTHER_WORKSPACE_ID, focus: { provider: 'linear' } }));

    expect(await openStudios()).toEqual(['inbox']);
    expect(useAppStore.getState().currentWorkspaceId).toBe('ws-2');
  });

  it('does not open the inbox here when the other workspace opens in its own window', async () => {
    useAppStore.setState({ openWorkspace: async () => ({ kind: 'opened' }) });
    renderHarness();
    act(() => overlays().openSettings());

    act(() => openInboxStudio({ workspaceId: OTHER_WORKSPACE_ID, focus: { provider: 'linear' } }));

    expect(await openStudios()).toEqual([]);
    expect(useAppStore.getState().currentWorkspaceId).toBe(WORKSPACE_ID);
  });
});

describe('app overlay hook', () => {
  it('leaves the add workspace studio closed after it closes, with no settings page behind it', async () => {
    renderHarness();
    act(() => openNewWorkspace());
    expect(await openStudios()).toEqual(['addWorkspace']);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(await openStudios()).toEqual([]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('mounts settings with the requested scope', async () => {
    renderHarness();

    act(() => openSettings({ scope: 'workspace' }));

    expect(await openStudios()).toEqual(['settings']);
    expect(screen.getByTestId('studio').getAttribute('data-scope')).toBe('workspace');
  });

  it.each([
    ['inbox', () => openInboxStudio({ focus: {} })],
    ['impact', () => openImpactStudio({})],
    ['changelog', openChangelogStudio],
    ['addWorkspace', openNewWorkspace],
    ['guide', () => openGuideChapter({ id: 'start' })],
  ])('mounts the %s studio from its opener', async (kind, open) => {
    renderHarness();

    act(() => open());

    expect(await openStudios()).toEqual([kind]);
  });

  it('mounts the inbox focused on the provider it names', async () => {
    renderHarness();

    act(() => openInboxStudio({ focus: { provider: 'linear' } }));

    expect(await openStudios()).toEqual(['inbox']);
    expect(screen.getByTestId('studio').getAttribute('data-provider')).toBe('linear');
  });

  it('opens impact on spend', async () => {
    renderHarness();

    act(() => openImpactStudio({ scope: { kind: 'spend' } }));
    expect(await openStudios()).toEqual(['impact']);
    expect(screen.getByTestId('studio').getAttribute('data-scope')).toBe('spend');
  });

  it('replaces the open studio when a door opener runs', async () => {
    renderHarness();

    act(() => overlays().openInbox());
    expect(await openStudios()).toEqual(['inbox']);

    act(() => openWorkspacePage({ section: 'workflows' }));
    expect(await openStudios()).toEqual(['workspace']);
    expect(screen.getByTestId('studio').getAttribute('data-tab')).toBe('workflows');
  });

  it('leaves only settings when the shortcut help opens over another studio', async () => {
    renderHarness();

    act(() => overlays().openInbox());
    act(() => overlays().openShortcutHelp());

    expect(await openStudios()).toEqual(['settings']);
    expect(screen.getByTestId('studio').getAttribute('data-section')).toBe('shortcuts');
  });

  it('opens the workflows as a tab of the workspace page', async () => {
    renderHarness();

    act(() => openWorkflowsPage());

    expect(await openStudios()).toEqual(['workspace']);
    expect(screen.getByTestId('studio').getAttribute('data-tab')).toBe('workflows');
  });

  it('opens Settings on the iPhone page when pairing opens over workflows', async () => {
    renderHarness();

    act(() => openWorkspacePage({ section: 'workflows' }));
    act(() => openPairDevice());

    expect(await openStudios()).toEqual(['settings']);
    const page = screen.getByTestId('studio');
    expect(page.getAttribute('data-scope')).toBe('app');
    expect(page.getAttribute('data-section')).toBe('iphone');
  });

  it('leaves nothing open after settings, then pairing, then close', async () => {
    renderHarness();

    act(() => overlays().openSettings());
    act(() => openPairDevice());
    expect(await openStudios()).toEqual(['settings']);
    expect(screen.getByTestId('studio').getAttribute('data-section')).toBe('iphone');

    fire({ name: 'goodboy:reveal-chat' });

    expect(await openStudios()).toEqual([]);
  });
});

describe('app overlay hook, workspace launcher', () => {
  const renderLauncher = () => render(<Harness isLauncher />);

  it('mounts settings over the launcher from the settings opener', async () => {
    renderLauncher();

    act(() => overlays().openSettings());

    expect(await openStudios()).toEqual(['settings']);
    expect(screen.getByTestId('launcher')).toBeDefined();
    expect(overlays().studio).toBeNull();
  });

  it('mounts the palette over the launcher', async () => {
    renderLauncher();

    act(() => overlays().openPalette());

    expect(await openStudios()).toEqual(['palette']);
  });

  it.each([
    ['guide', () => openGuideChapter({ id: 'start' })],
    ['changelog', openChangelogStudio],
  ])('mounts the %s studio over the launcher', async (kind, open) => {
    renderLauncher();

    act(() => open());

    expect(await openStudios()).toEqual([kind]);
  });

  it('opens New workspace in place on Home, with no studio over it, and Cancel goes back', async () => {
    renderLauncher();

    act(() => openNewWorkspace());

    expect(await openStudios()).toEqual([]);
    expect(screen.getByTestId('launcher').getAttribute('data-creating')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await act(async () => undefined);
    expect(screen.getByTestId('launcher').getAttribute('data-creating')).toBe('false');
    expect(useAppStore.getState().appStudio).toBeNull();
  });

  it('answers no start-new-project event: Start from scratch lives inside New workspace', async () => {
    renderLauncher();

    fire({ name: 'goodboy:start-new-project' });

    await act(async () => undefined);
    expect(screen.getByTestId('launcher').getAttribute('data-creating')).toBe('false');
    expect(useAppStore.getState().appStudio).toBeNull();
  });

  it('keeps workspace studios closed while no workspace is open', async () => {
    renderLauncher();

    act(() => openImpactStudio({}));

    expect(await openStudios()).toEqual([]);
  });
});
