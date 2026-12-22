// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  olderRunsSpies,
  storySpies,
  type StoryStore,
} from '../../storyHarness';
import {
  SETTING_CHAT_IMAGES,
  SETTING_CONTEXT_LEARNINGS,
  SETTING_EDITOR_BINARY,
  SETTING_HIDDEN_MODELS,
  SETTING_HIDDEN_MODELS_SEEN,
  SETTING_LAST_SESSION_ID,
  SETTING_LAST_WORKSPACE_ID,
  SETTING_PROFILE_NAME,
  SETTING_REOPEN_LAST,
  SETTING_SHELL_TOUR,
  SETTING_SIDEBAR_HIDDEN,
} from '../../../features/settings/settings';
import { isLearningsOn } from '../../../features/context/contextSwitches';
import { isChatImagesOn } from '../chats/isChatImagesOn';
import { SETTING_CHANGELOG_SEEN } from '../changelog/state';
import { SETTING_LISTED_MODELS } from '../providers/listedModelsSetting';
import { SETTING_UNAVAILABLE_MODELS } from '../providers/unavailableModelsSetting';
import { NewerDatabaseError } from '../../../shared/lib/newerDatabase';
import { brandId } from '@goodboy/types';
import { firstWorkspacePaint } from './firstWorkspacePaint';
import type {
  Agent,
  AgentId,
  IsoDateTime,
  PlanId,
  PlanWithCount,
  ProjectId,
  ProviderRunId,
  Session,
  SessionId,
  Workspace,
  WorkspaceId,
} from '@goodboy/types';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db/older-runs-export', async () =>
  (await import('../../storyHarness')).olderRunsExportModuleMock(),
);
vi.mock('../../../shared/lib/dbBoot', async () =>
  (await import('../../storyHarness')).dbBootModuleMock(),
);
vi.mock('../../../features/onboarding/onboardingSettings', async () =>
  (await import('../../storyHarness')).onboardingStoreModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/workflows/workflows', async () =>
  (await import('../../storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../shared/lib/editor', async () =>
  (await import('../../storyHarness')).editorModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../storyHarness')).plansModuleMock(),
);
vi.mock('../../../features/integrations/linear/client', async () =>
  (await import('../../storyHarness')).linearClientModuleMock(),
);
vi.mock('../../../features/integrations/github/github', async () =>
  (await import('../../storyHarness')).githubModuleMock(),
);
vi.mock('@goodboy/core/workflows', async (importOriginal) =>
  (await import('../../storyHarness')).coreWorkflowsModuleMock({ importOriginal }),
);
vi.mock('@goodboy/core/github', async (importOriginal) =>
  (await import('../../storyHarness')).coreGithubModuleMock({ importOriginal }),
);
vi.mock('../../../features/scripts/scripts', async () =>
  (await import('../../storyHarness')).scriptsModuleMock(),
);
vi.mock('../../../features/terminal/terminal', async () =>
  (await import('../../storyHarness')).terminalModuleMock(),
);
vi.mock('../../../features/settings/config-export', async () =>
  (await import('../../storyHarness')).configExportModuleMock(),
);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('store contract', () => {
  beforeEach(async () => {
    await resetStoryStore();
    vi.stubGlobal('requestIdleCallback', (callback: () => void) => {
      queueMicrotask(callback);
      return 0;
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  describe('boot', () => {
    it('initial state defaults to pending bootPhase and not hydrated', async () => {
      const store = useAppStore;
      expect(store.getState().bootPhase).toBe('pending');
      expect(store.getState().hydrated).toBe(false);
    });

    it('after hydrate the boot phase reaches ready (no workspaces configured)', async () => {
      const store = useAppStore;
      await store.getState().hydrate();
      const s = store.getState();
      expect(s.hydrated).toBe(true);
      expect(s.bootPhase).toBe('ready');
    });

    it('warns once, grouped across launches, when saved integration keys stay out of the keychain', async () => {
      const store = useAppStore;
      const invokeImpl = storySpies.tauriInvoke.getMockImplementation();
      storySpies.tauriInvoke.mockImplementation(async (command?: unknown, args?: unknown) => {
        if (command === 'integration_credentials_adopt') {
          throw new Error('keychain is locked');
        }
        return invokeImpl?.(command, args);
      });

      await store.getState().hydrate();

      expect(store.getState().notifications).toContainEqual(
        expect.objectContaining({
          severity: 'warning',
          title: "Couldn't move saved integration keys to the keychain",
          body: 'keychain is locked\nCheck the current state before trying again.',
          coalesceKey: 'boot:integration-key-adoption',
        }),
      );
    });

    it('stops the running agents of every workspace except the runs the backend still holds', async () => {
      const store = useAppStore;
      const { stopGhostAgents } = await import('@goodboy/db');
      const invokeImpl = storySpies.tauriInvoke.getMockImplementation();
      storySpies.tauriInvoke.mockImplementation(async (command?: unknown, args?: unknown) => {
        if (command === 'turn_list_live') {
          return ['run-live'];
        }
        return invokeImpl?.(command, args);
      });

      await store.getState().hydrate();

      expect(vi.mocked(stopGhostAgents)).toHaveBeenCalledWith({
        db: expect.anything(),
        keepRunIds: ['run-live'],
        launchId: 'launch-story',
        nowMs: expect.any(Number),
      });
    });

    it('reattaches live scripts and terminals during hydration', async () => {
      const store = useAppStore;

      await store.getState().hydrate();

      await vi.waitFor(() => {
        expect(storySpies.tauriInvoke).toHaveBeenCalledWith('workspace_script_list_live');
        expect(storySpies.tauriInvoke).toHaveBeenCalledWith('terminal_list_live');
      });
    });

    it('reports the elapsed time of every boot breadcrumb that awaits work', async () => {
      type BreadcrumbDetailParams = { phase: string };

      const store = useAppStore;
      let clock = 0;
      const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => clock);
      storySpies.runDbMigrations.mockImplementationOnce(async () => {
        clock = 10;
      });
      storySpies.getSetting.mockImplementation(async (_db: unknown, key: string) => {
        if (key === SETTING_EDITOR_BINARY) {
          clock = 1_010;
        }
        return null;
      });
      storySpies.listProviderCredentials.mockImplementationOnce(async () => {
        for (let tick = 0; tick < 200; tick += 1) {
          await Promise.resolve();
        }
        clock = 1_040;
        return [];
      });
      storySpies.listWorkspaces.mockImplementationOnce(async () => {
        for (let tick = 0; tick < 400; tick += 1) {
          await Promise.resolve();
        }
        clock = 1_105;
        return [];
      });

      await store.getState().hydrate();
      nowSpy.mockRestore();

      const calls = storySpies.tauriInvoke.mock.calls as unknown as ReadonlyArray<
        ReadonlyArray<unknown>
      >;
      const breadcrumbDetail = ({ phase }: BreadcrumbDetailParams): unknown => {
        const call = calls.find(([command, payload]) => {
          if (command !== 'boot_breadcrumb') {
            return false;
          }
          if (typeof payload !== 'object' || payload === null) {
            return false;
          }
          if (!('phase' in payload)) {
            return false;
          }
          return payload.phase === phase;
        });
        if (call === undefined) {
          return undefined;
        }
        const payload = call[1];
        if (typeof payload !== 'object' || payload === null) {
          return undefined;
        }
        if (!('detail' in payload)) {
          return undefined;
        }
        return payload.detail;
      };

      expect(breadcrumbDetail({ phase: 'migrating' })).toBe('ms=10');
      expect(breadcrumbDetail({ phase: 'loading-settings' })).toBe('ms=1000');
      expect(breadcrumbDetail({ phase: 'detecting-cli' })).toBe('ms=1030');
      expect(breadcrumbDetail({ phase: 'loading-workspaces' })).toBe('ms=1095');
      expect(breadcrumbDetail({ phase: 'ready' })).toBe('ms=1105,ok');
    });

    it('joins the in-flight hydration instead of starting a second run on retry', async () => {
      const store = useAppStore;
      let releaseFirst: () => void = () => undefined;
      storySpies.listWorkspaces.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            releaseFirst = () => resolve([]);
          }),
      );

      void store.getState().hydrate();
      await vi.waitFor(() => {
        expect(storySpies.listWorkspaces).toHaveBeenCalledOnce();
      });

      const retry = store.getState().retryHydrate();
      releaseFirst();
      await retry;

      expect(storySpies.listWorkspaces).toHaveBeenCalledOnce();
      expect(storySpies.runDbMigrations).toHaveBeenCalledOnce();
      expect(store.getState().bootPhase).toBe('ready');
    });

    it('saves older runs as notes after the first workspace paint and never before the workspaces are read', async () => {
      olderRunsSpies.listSessionsWithOlderRuns.mockResolvedValueOnce(['session-1']);
      const openGate = vi.spyOn(firstWorkspacePaint, 'open');

      await useAppStore.getState().hydrate();
      await vi.waitFor(() => {
        expect(olderRunsSpies.exportOlderRunsOfSession).toHaveBeenCalledWith(
          expect.objectContaining({ sessionId: 'session-1' }),
        );
      });

      const [exportedAt] = olderRunsSpies.exportOlderRunsOfSession.mock.invocationCallOrder;
      const [migratedAt] = storySpies.runDbMigrations.mock.invocationCallOrder;
      const [readAt] = storySpies.listWorkspaces.mock.invocationCallOrder;
      const [paintedAt] = openGate.mock.invocationCallOrder;
      openGate.mockRestore();
      expect(exportedAt).toBeGreaterThan(migratedAt!);
      expect(exportedAt).toBeGreaterThan(readAt!);
      expect(exportedAt).toBeGreaterThan(paintedAt!);
    });

    it('reloads the artifacts of a session already on screen once its older runs are notes', async () => {
      olderRunsSpies.listSessionsWithOlderRuns.mockResolvedValueOnce(['session-1', 'session-2']);
      const loadSessionArtifacts = vi.fn(async (_sessionId: string) => undefined);
      useAppStore.setState({
        loadSessionArtifacts,
        sessionArtifacts: { [brandId<SessionId>({ value: 'session-1' })]: [] },
      });

      await useAppStore.getState().hydrate();

      await vi.waitFor(() => {
        expect(loadSessionArtifacts).toHaveBeenCalledWith('session-1');
      });
      expect(loadSessionArtifacts).not.toHaveBeenCalledWith('session-2');
    });

    it('saves older runs as notes when no workspace opens at launch', async () => {
      olderRunsSpies.listSessionsWithOlderRuns.mockResolvedValueOnce(['session-1']);
      storySpies.listWorkspaces.mockResolvedValueOnce([]);

      await useAppStore.getState().hydrate();

      await vi.waitFor(() => {
        expect(olderRunsSpies.exportOlderRunsOfSession).toHaveBeenCalledOnce();
      });
      expect(useAppStore.getState().bootPhase).toBe('ready');
    });

    it('drops the saved older runs after every session is exported, on each launch', async () => {
      olderRunsSpies.listSessionsWithOlderRuns.mockResolvedValueOnce(['session-1', 'session-2']);

      await useAppStore.getState().hydrate();
      await vi.waitFor(() => {
        expect(olderRunsSpies.dropExportedOlderRuns).toHaveBeenCalledOnce();
      });

      const [droppedAt] = olderRunsSpies.dropExportedOlderRuns.mock.invocationCallOrder;
      const lastExportedAt = Math.max(
        ...olderRunsSpies.exportOlderRunsOfSession.mock.invocationCallOrder,
      );
      expect(droppedAt).toBeGreaterThan(lastExportedAt);
    });

    it('boots on and reports when the saved older runs cannot be dropped', async () => {
      olderRunsSpies.dropExportedOlderRuns.mockRejectedValueOnce(new Error('database is locked'));
      const reportError = vi.fn(async () => undefined);
      useAppStore.setState({ reportError });

      await useAppStore.getState().hydrate();
      await vi.waitFor(() => {
        expect(reportError).toHaveBeenCalledOnce();
      });

      expect(useAppStore.getState().bootPhase).toBe('ready');
    });

    it('boots on, exports the other sessions and reports once when one session fails', async () => {
      olderRunsSpies.listSessionsWithOlderRuns.mockResolvedValueOnce([
        'session-1',
        'session-2',
        'session-3',
      ]);
      olderRunsSpies.exportOlderRunsOfSession
        .mockRejectedValueOnce(new Error('database is locked'))
        .mockResolvedValueOnce({ status: 'exported', runs: 1 })
        .mockResolvedValueOnce({ status: 'exported', runs: 1 });
      const reportError = vi.fn(async () => undefined);
      useAppStore.setState({ reportError });

      await useAppStore.getState().hydrate();
      await vi.waitFor(() => {
        expect(reportError).toHaveBeenCalledOnce();
      });

      expect(useAppStore.getState().bootPhase).toBe('ready');
      expect(olderRunsSpies.exportOlderRunsOfSession).toHaveBeenCalledTimes(3);
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Couldn't save older runs as notes",
          severity: 'warning',
          error: expect.objectContaining({ message: 'database is locked' }),
        }),
      );
    });

    it('boots on and reports when the sessions to export cannot be listed', async () => {
      olderRunsSpies.listSessionsWithOlderRuns.mockRejectedValueOnce(new Error('disk full'));
      const reportError = vi.fn(async () => undefined);
      useAppStore.setState({ reportError });

      await useAppStore.getState().hydrate();
      await vi.waitFor(() => {
        expect(reportError).toHaveBeenCalledOnce();
      });

      expect(useAppStore.getState().bootPhase).toBe('ready');
      expect(olderRunsSpies.exportOlderRunsOfSession).not.toHaveBeenCalled();
    });

    it('runs the database migrations once when two hydrations start concurrently', async () => {
      const store = useAppStore;

      await Promise.all([store.getState().hydrate(), store.getState().hydrate()]);

      expect(storySpies.runDbMigrations).toHaveBeenCalledOnce();
      expect(store.getState().bootPhase).toBe('ready');
    });

    it('still restarts hydration when retry runs after a failed attempt', async () => {
      const store = useAppStore;
      storySpies.listWorkspaces.mockRejectedValueOnce(new Error('boom'));

      await store.getState().hydrate();
      expect(store.getState().bootPhase).toBe('error');
      expect(store.getState().bootFailedPhase).toBe('loading-workspaces');

      await store.getState().retryHydrate();

      expect(store.getState().bootPhase).toBe('ready');
      expect(store.getState().bootFailedPhase).toBeNull();
      expect(storySpies.runDbMigrations).toHaveBeenCalledTimes(2);
    });

    it('stops on a failed migration with its error and boots on retry', async () => {
      const store = useAppStore;
      storySpies.runDbMigrations.mockRejectedValueOnce(
        new Error('sqlite error: no such table: resolve_attempts'),
      );

      await store.getState().hydrate();

      expect(store.getState().bootPhase).toBe('error');
      expect(store.getState().bootFailedPhase).toBe('migrating');
      expect(store.getState().error).toContain('no such table: resolve_attempts');
      expect(storySpies.listWorkspaces).not.toHaveBeenCalled();

      await store.getState().retryHydrate();

      expect(store.getState().bootPhase).toBe('ready');
      expect(storySpies.runDbMigrations).toHaveBeenCalledTimes(2);
    });

    it('blocks on a database from a newer build and boots after restoring its backup', async () => {
      const store = useAppStore;
      const snapshot = '/tmp/data.db.pre-m174-from-m173-20260901T120000000Z.bak';
      storySpies.runDbMigrations.mockRejectedValueOnce(
        new NewerDatabaseError({ message: 'newer', restorableSnapshot: snapshot }),
      );

      await store.getState().hydrate();
      expect(store.getState().bootPhase).toBe('error');
      expect(store.getState().newerDatabase).toEqual({ restorableSnapshot: snapshot });

      await store.getState().restoreNewerDatabaseBackup();

      expect(storySpies.restoreMigrationSnapshot).toHaveBeenCalledWith({ path: snapshot });
      expect(store.getState().bootPhase).toBe('ready');
      expect(store.getState().newerDatabase).toBeNull();
    });

    it('survives a boot breadcrumb command that throws synchronously', async () => {
      const store = useAppStore;
      storySpies.tauriInvoke.mockImplementation(((command: unknown) => {
        if (command === 'boot_breadcrumb') {
          throw new Error('breadcrumb sink exploded');
        }
        return Promise.resolve(command === 'browser_stale_tab_sessions' ? [] : null);
      }) as never);

      await store.getState().hydrate();

      expect(store.getState().bootPhase).toBe('ready');
      expect(store.getState().error).toBeNull();
    });

    it('never leaves the breadcrumb rejection unhandled', async () => {
      const store = useAppStore;
      const unhandled = vi.fn();
      process.on('unhandledRejection', unhandled);
      storySpies.tauriInvoke.mockImplementation(((command: unknown) => {
        if (command === 'boot_breadcrumb') {
          return {
            then: (_onFulfilled: unknown, onRejected: (reason: unknown) => void) => {
              onRejected(new Error('breadcrumb sink exploded'));
            },
          };
        }
        return Promise.resolve(command === 'browser_stale_tab_sessions' ? [] : null);
      }) as never);

      await store.getState().hydrate();
      await new Promise((resolve) => setImmediate(resolve));
      process.off('unhandledRejection', unhandled);

      expect(unhandled).not.toHaveBeenCalled();
      expect(store.getState().bootPhase).toBe('ready');
    });

    it('loads notifications at boot without waiting for the bell to mount', async () => {
      const store = useAppStore;
      await store.getState().hydrate();
      expect(storySpies.listNotifications).toHaveBeenCalled();
    });

    it('reads every boot setting in one call', async () => {
      const store = useAppStore;
      const bootKeys = [
        SETTING_EDITOR_BINARY,
        SETTING_LAST_WORKSPACE_ID,
        SETTING_LAST_SESSION_ID,
        SETTING_REOPEN_LAST,
        SETTING_HIDDEN_MODELS,
        SETTING_HIDDEN_MODELS_SEEN,
        SETTING_CONTEXT_LEARNINGS,
        SETTING_CHAT_IMAGES,
        SETTING_UNAVAILABLE_MODELS,
        SETTING_LISTED_MODELS,
        SETTING_SIDEBAR_HIDDEN,
        SETTING_PROFILE_NAME,
        SETTING_SHELL_TOUR,
      ];
      storySpies.getSettings.mockClear();

      await store.getState().hydrate();

      expect(storySpies.getSettings).toHaveBeenCalledTimes(1);
      expect(storySpies.getSettings).toHaveBeenCalledWith({
        db: expect.anything(),
        keys: bootKeys,
      });
    });

    it('restores the hidden sidebar, the profile name and the tour answer from the saved values', async () => {
      const store = useAppStore;
      const saved = new Map<string, string>([
        [SETTING_SIDEBAR_HIDDEN, '1'],
        [SETTING_PROFILE_NAME, 'Acme Ops'],
        [SETTING_SHELL_TOUR, 'seen'],
      ]);
      storySpies.getSettings.mockImplementationOnce(
        async ({ keys }: { readonly keys: ReadonlyArray<string> }) =>
          new Map([...saved].filter(([key]) => keys.includes(key))),
      );
      let settingsAtShell: Record<string, string> | null = null;
      const unsubscribe = store.subscribe((state) => {
        if (state.isShellReady && settingsAtShell === null) {
          settingsAtShell = { ...state.settings };
        }
      });

      await store.getState().hydrate();
      unsubscribe();

      expect(settingsAtShell).toMatchObject({
        [SETTING_SIDEBAR_HIDDEN]: '1',
        [SETTING_PROFILE_NAME]: 'Acme Ops',
        [SETTING_SHELL_TOUR]: 'seen',
      });
      expect(store.getState().settings[SETTING_SIDEBAR_HIDDEN]).toBe('1');
    });

    it('keeps the learnings and chat image switches off after a restart when they were turned off', async () => {
      const store = useAppStore;
      const off = new Set<string>([SETTING_CONTEXT_LEARNINGS, SETTING_CHAT_IMAGES]);
      storySpies.getSetting.mockImplementation(async (_db: unknown, key: string) =>
        off.has(key) ? 'false' : null,
      );
      let switchesAtRestore: ReadonlyArray<boolean> = [];
      const unsubscribe = store.subscribe((state) => {
        if (state.bootPhase === 'restoring-session' && switchesAtRestore.length === 0) {
          switchesAtRestore = [isLearningsOn({ settings: state.settings })];
        }
      });

      await store.getState().hydrate();
      unsubscribe();

      const state = store.getState();
      expect(switchesAtRestore).toEqual([false]);
      expect(isLearningsOn({ settings: state.settings })).toBe(false);
      expect(isChatImagesOn({ state })).toBe(false);
    });

    it('hydrates the changelog seen marker before the boot phase reaches ready', async () => {
      const store = useAppStore;
      let bootPhaseAtCall: string | null = null;
      storySpies.getSetting.mockImplementation(async (_db: unknown, key: string) => {
        if (key === SETTING_CHANGELOG_SEEN) {
          bootPhaseAtCall = store.getState().bootPhase;
        }
        return null;
      });

      await store.getState().hydrate();

      expect(bootPhaseAtCall).not.toBeNull();
      expect(bootPhaseAtCall).not.toBe('ready');
    });

    it('finds the session folders left behind on disk without a notification of its own', async () => {
      const store = useAppStore;
      storySpies.listWorkspaces.mockResolvedValueOnce([
        {
          id: 'ws-1' as WorkspaceId,
          name: 'demo',
          slug: 'demo',
          overrides: {
            defaultProviderId: null,
            defaultBranchPrefix: null,
            defaultVerbosity: null,
            providerBindings: null,
            taskModels: null,
            roleModels: null,
            parallelAgents: null,
            providerPool: null,
            attributionFooter: null,
            replyVoice: null,
            replyStyleNote: null,
            replyTemplateFixed: null,
            replyTemplateNoChange: null,
            resolveOnGithub: null,
            resolveCommitStyle: null,
            afterMerge: null,
            defaultBranchTemplate: null,
          },
          createdAt: '2026-01-01T00:00:00.000Z' as IsoDateTime,
          updatedAt: '2026-01-01T00:00:00.000Z' as IsoDateTime,
        },
      ]);
      storySpies.listProjectsForWorkspace.mockResolvedValue([
        {
          id: 'project-1' as ProjectId,
          workspaceId: 'ws-1' as WorkspaceId,
          name: 'demo',
          rootPath: '/repo',
          kind: 'repo',
          overrides: {
            defaultProviderId: null,
            defaultBranchPrefix: null,
            defaultVerbosity: null,
            providerBindings: null,
            taskModels: null,
            roleModels: null,
            parallelAgents: null,
            providerPool: null,
            attributionFooter: null,
            replyVoice: null,
            replyStyleNote: null,
            replyTemplateFixed: null,
            replyTemplateNoChange: null,
            resolveOnGithub: null,
            resolveCommitStyle: null,
            afterMerge: null,
            defaultBranchTemplate: null,
          },
          createdAt: '2026-01-01T00:00:00.000Z' as IsoDateTime,
          updatedAt: '2026-01-01T00:00:00.000Z' as IsoDateTime,
        },
      ]);
      storySpies.scanOrphanWorktrees.mockResolvedValue([
        {
          path: '/repo/.goodboy/worktrees/gb-ghost',
          name: 'gb-ghost',
          isRegistered: false,
        },
      ]);

      try {
        await store.getState().hydrate();
        await store.getState().setCurrentWorkspace({ id: brandId<WorkspaceId>({ value: 'ws-1' }) });

        await vi.waitFor(() => {
          expect(store.getState().orphanWorktrees['ws-1']).toHaveLength(1);
        });
      } finally {
        storySpies.scanOrphanWorktrees.mockReset();
      }
      expect(storySpies.insertNotification).not.toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ kind: 'orphan-worktrees' }),
      );
    });
  });
});
