// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));
vi.mock('../../shared/lib/db', () => ({
  tauriDatabase: {
    exec: async () => undefined,
    execute: async () => ({ rowsAffected: 0 }),
    select: async () => [],
  },
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { openLens } from '../../features/session/openLens';
import { selectIsContextTabOpen } from '../../store/slices/contextDrawer/selectIsContextTabOpen';
import type { Session } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { branchPlace, sessionPlace } from '../../store/slices/navigation/place';
import { ToastProvider } from '../../shared/components/Toast';
import { KeepAliveWorkSurface } from '../../app/components/KeepAliveWorkSurface';
import { DrawerHost } from '../../app/components/DrawerHost';
import { SessionTools } from '../../features/session/components/SessionTools';
import {
  EXPANDED_THREAD_ID,
  SESSION as RESOLVE_SESSION,
  seedResolveScene,
} from '../../app/components/MockScene/scenes/resolveSeed';
import { BranchPage } from '../../features/branch/components/BranchPage';
import { seedSessionWithMounts } from '../helpers/seedSessionWithMounts';
import { WORKSPACE_ID, seedBoardScene } from '../../app/components/MockScene/scenes/BoardScene';
import {
  SETTINGS_WORKSPACE,
  seedSettingsBase,
} from '../../app/components/MockScene/scenes/audit/settingsSeed';
import { OnboardingWizard } from '../../features/onboarding/OnboardingWizard';
import { resumeSetup } from '../../features/onboarding/onboardingSettings';
import { agentStatus } from '../../features/onboarding/OnboardingWizard/testing/agentHandlers';
import { buildProviderList, type ProviderStatuses } from '../../features/providers/providers';
import { SessionDraftPane } from '../../features/session/components/SessionDraftPane';
import { InboxDetail } from '../../features/inbox/components/InboxStudio/InboxDetail';
import type { InboxProvider, InboxRecord } from '../../features/inbox/types';
import { ConnectionsStudio } from '../../features/connections/components/ConnectionsStudio';

const NO_ERRORS: Readonly<Record<InboxProvider, string | null>> = {
  github: null,
  gitlab: null,
  linear: null,
  jira: null,
  sentry: null,
  slack: null,
  bitbucket: null,
};

const ISSUE_TITLE = 'The ledger-core importer drops rows with a trailing comma';

const GITHUB_RECORD: InboxRecord = {
  key: 'github:issue:412',
  provider: 'github',
  kind: 'issue',
  identifier: '#412',
  title: ISSUE_TITLE,
  state: 'open',
  stateLabel: 'Open',
  updatedAt: '2026-08-21T09:00:00.000Z',
  url: 'https://example.invalid/acme/ledger-core/issues/412',
  context: 'acme/ledger-core',
  payload: {
    provider: 'github',
    kind: 'issue',
    issue: {
      number: 412,
      title: ISSUE_TITLE,
      body: 'Rows that end with a comma never reach the ledger.',
      url: 'https://example.invalid/acme/ledger-core/issues/412',
      state: 'OPEN',
      labels: [],
      updatedAt: '2026-08-21T09:00:00.000Z',
    },
    sessionId: null,
  },
};

const CLAUDE_ONLY: ProviderStatuses = {
  anthropic: agentStatus({ id: 'anthropic', binary: 'claude', version: '2.1.321' }),
  codex: agentStatus({ id: 'codex', binary: 'codex' }),
  cursor: agentStatus({ id: 'cursor', binary: 'cursor-agent' }),
  gemini: agentStatus({ id: 'gemini', binary: 'agy' }),
  copilot: agentStatus({ id: 'copilot', binary: 'copilot' }),
  opencode: agentStatus({ id: 'opencode', binary: 'opencode' }),
  openrouter: agentStatus({ id: 'openrouter', binary: 'opencode' }),
  moonshot: agentStatus({ id: 'moonshot', binary: 'opencode' }),
  custom: agentStatus({ id: 'custom', binary: 'opencode' }),
  acp: agentStatus({ id: 'acp', binary: 'goodboy-acp' }),
};

type StoreState = ReturnType<StoryStore['getState']>;

let useAppStore: StoryStore;
let consoleErrors: Array<string> = [];
let restoreActions: Partial<StoreState> = {};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  consoleErrors = [];
  const logError = console.error;
  vi.spyOn(console, 'error').mockImplementation((...args: ReadonlyArray<unknown>) => {
    consoleErrors.push(args.map(String).join(' '));
    logError(...args);
  });
});

afterEach(() => {
  cleanup();
  useAppStore.setState(restoreActions);
  restoreActions = {};
  vi.restoreAllMocks();
});

const stubActions = (actions: Partial<StoreState>): void => {
  const state = useAppStore.getState();
  const originals = Object.fromEntries(
    Object.keys(actions).map((key) => [key, state[key as keyof StoreState]]),
  );
  restoreActions = { ...originals, ...restoreActions };
  useAppStore.setState(actions);
};

const settle = async (): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
};

const mountFlow = async (ui: ReactNode): Promise<void> => {
  render(<ToastProvider>{ui}</ToastProvider>);
  await settle();
};

const expectNoRenderLoop = (): void => {
  expect(consoleErrors.filter((line) => line.includes('Maximum update depth'))).toEqual([]);
};

describe('main flows on the real store', () => {
  it('starts the first session from the onboarding wizard', async () => {
    seedSettingsBase();
    const startSessionFromDraft = vi.fn(async () => ({ id: 'session-started' }) as Session);
    stubActions({
      hydrated: true,
      startSessionFromDraft,
      probeAgent: vi.fn(async () => undefined),
      providerStatus: CLAUDE_ONLY.anthropic,
      codexStatus: CLAUDE_ONLY.codex,
      cursorStatus: CLAUDE_ONLY.cursor,
      geminiStatus: CLAUDE_ONLY.gemini,
      providers: buildProviderList(
        CLAUDE_ONLY,
        { anthropic: { state: 'connected', identity: 'dana@harborline.dev' } },
        new Set(),
      ),
      loadSetting: vi.fn(async () => null),
      loadWorkspaceValue: vi.fn(async () => null),
    });

    await mountFlow(<OnboardingWizard />);
    await act(async () => {
      resumeSetup();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Your task' }), {
      target: { value: 'Retry failed payouts with backoff in ledger-core' },
    });
    fireEvent.click(await screen.findByRole('button', { name: /^Start/ }));

    await waitFor(() => expect(startSessionFromDraft).toHaveBeenCalledOnce());
    expect(startSessionFromDraft).toHaveBeenCalledWith({
      workspaceId: SETTINGS_WORKSPACE.id,
      shouldKeepOtherText: true,
      start: expect.objectContaining({
        kind: 'workflow-run',
        goal: expect.stringContaining('Retry failed payouts'),
      }),
    });
    const projectId = useAppStore.getState().projects[0]?.id ?? null;
    expect(useAppStore.getState().sessionDrafts[SETTINGS_WORKSPACE.id]?.projectIds).toEqual(
      projectId === null ? [] : [projectId],
    );
    expectNoRenderLoop();
  });

  it('starts a session from the new session draft', async () => {
    seedBoardScene();
    const startSessionFromDraft = vi.fn(async () => ({ id: 'session-started' }) as Session);
    stubActions({
      startSessionFromDraft,
      loadSetting: vi.fn(async () => null),
      loadWorkspaceValue: vi.fn(async () => null),
    });

    await mountFlow(<SessionDraftPane workspaceId={WORKSPACE_ID} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Goal' }), {
      target: { value: 'Read the ledger-core importer' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));

    await waitFor(() => expect(startSessionFromDraft).toHaveBeenCalledOnce());
    expect(startSessionFromDraft).toHaveBeenCalledWith({
      workspaceId: WORKSPACE_ID,
      start: expect.objectContaining({
        kind: 'workflow-run',
        goal: 'Read the ledger-core importer',
      }),
    });
    expectNoRenderLoop();
  });

  it('starts an inbox issue in the new session draft with the issue picked', async () => {
    seedBoardScene();
    const requestIssueBrief = vi.fn(async () => undefined);
    const onNewSession = vi.fn();
    window.addEventListener('goodboy:new-session', onNewSession);
    stubActions({
      createSession: vi.fn() as unknown as StoreState['createSession'],
      requestIssueBrief,
    });

    await mountFlow(
      <InboxDetail
        record={GITHUB_RECORD}
        workspaceId={WORKSPACE_ID}
        rootPath="/mock/acme/ledger-core"
        errors={NO_ERRORS}
        onRefresh={() => undefined}
        onClose={() => undefined}
        onDeselect={() => undefined}
        onOpenFull={null}
        star={null}
        launchFocusRequest={0}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() =>
      expect(useAppStore.getState().sessionDrafts[WORKSPACE_ID]).toMatchObject({
        pickedIssues: [expect.objectContaining({ provider: 'github', identifier: '#412' })],
      }),
    );
    expect(requestIssueBrief).not.toHaveBeenCalled();
    expect(onNewSession).toHaveBeenCalledOnce();
    expect(screen.queryByRole('region', { name: /^Start from/ })).toBeNull();
    window.removeEventListener('goodboy:new-session', onNewSession);
    expectNoRenderLoop();
  });

  it('accepts a review comment in Comments without talking to GitHub', async () => {
    seedResolveScene({ expandedThreadId: EXPANDED_THREAD_ID });
    const acceptResolveQueueItem = vi.fn(async () => undefined);
    const publishConversations = vi.fn(async () => undefined);
    stubActions({
      acceptResolveQueueItem:
        acceptResolveQueueItem as unknown as StoreState['acceptResolveQueueItem'],
      publishConversations: publishConversations as unknown as StoreState['publishConversations'],
    });

    await mountFlow(
      <>
        <BranchPage session={RESOLVE_SESSION} workingDir={null} />
        <DrawerHost />
      </>,
    );
    const bar = screen.getByRole('toolbar', { name: 'Comment actions' });
    fireEvent.click(within(bar).getByRole('button', { name: /^Apply fix/ }));

    await waitFor(() => expect(acceptResolveQueueItem).toHaveBeenCalledOnce());
    expect(acceptResolveQueueItem).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: RESOLVE_SESSION.id, revision: 1 }),
    );
    expect(publishConversations).not.toHaveBeenCalled();
    expectNoRenderLoop();
  });

  it('opens the diff from the Branch page', async () => {
    const sessionId = seedSessionWithMounts({ useAppStore });

    await mountFlow(
      <>
        <KeepAliveWorkSurface sessionId={sessionId} isActive />
      </>,
    );
    act(() => {
      useAppStore.getState().navigate({ to: branchPlace({ sessionId, tab: 'files' }) });
    });
    await settle();

    expect(useAppStore.getState().activeLens[sessionId]).toBe('branch');
    expect(useAppStore.getState().branchTab[sessionId]).toBe('files');
    expectNoRenderLoop();
  });

  it('opens the Context tab from its door and leaves it by another tab', async () => {
    const sessionId = seedSessionWithMounts({ useAppStore });

    await mountFlow(
      <>
        <SessionTools sessionId={sessionId} />
        <KeepAliveWorkSurface sessionId={sessionId} isActive />
        <DrawerHost />
      </>,
    );
    expect(selectIsContextTabOpen({ state: useAppStore.getState(), sessionId })).toBe(false);
    act(() => useAppStore.getState().openContextDrawer({ sessionId }));
    await settle();

    expect(useAppStore.getState().drawer).toBeNull();
    expect(selectIsContextTabOpen({ state: useAppStore.getState(), sessionId })).toBe(true);
    await screen.findByTestId('context-tab');
    act(() => openLens({ sessionId, lens: null }));
    await settle();

    expect(selectIsContextTabOpen({ state: useAppStore.getState(), sessionId })).toBe(false);
    expectNoRenderLoop();
  });

  it('opens one provider page in Accounts', async () => {
    seedSettingsBase();

    await mountFlow(
      <ConnectionsStudio
        currentWorkspace={SETTINGS_WORKSPACE}
        focus={{ kind: 'provider', provider: 'anthropic' }}
        onClose={() => undefined}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Claude' })).toBeDefined();
    expectNoRenderLoop();
  });
});
