// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { brandId } from '@goodboy/types';
import type {
  Agent,
  AgentId,
  IntegrationCredential,
  IntegrationCredentialId,
  IsoDateTime,
  PlanId,
  PlanWithCount,
  Project,
  ProjectId,
  ProviderRunId,
  Session,
  SessionId,
  SlackIntegrationConfig,
  Workspace,
  WorkspaceId,
  IntegrationBinding,
  IntegrationBindingId,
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
vi.mock('../../../features/integrations/sentry/client', async () =>
  (await import('../../storyHarness')).sentryClientModuleMock(),
);
vi.mock('../../../features/integrations/gitlab/client', async () =>
  (await import('../../storyHarness')).gitlabClientModuleMock(),
);
vi.mock('../../../features/integrations/jira/client', async () =>
  (await import('../../storyHarness')).jiraClientModuleMock(),
);
vi.mock('../../../features/integrations/slack/client', async () =>
  (await import('../../storyHarness')).slackClientModuleMock(),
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

const WS_ID = 'workspace-1' as WorkspaceId;
const WS_ID_2 = 'workspace-2' as WorkspaceId;

type SlackConfigParams = {
  readonly teamId: string;
  readonly teamName: string;
  readonly userId: string;
  readonly userName?: string;
};

const slackConfig = ({
  teamId,
  teamName,
  userId,
  userName,
}: SlackConfigParams): SlackIntegrationConfig => ({
  teamId,
  teamName,
  userId,
  ...(userName !== undefined ? { userName } : {}),
  followedChannels: [],
  hasSelectedChannels: true,
  includePrivate: false,
  agentPolicy: {
    readFollowed: 'allow',
    readOthers: 'off',
    reply: 'ask',
    react: 'allow',
  },
  signature: { agents: true, own: false, text: 'Written with Goodboy' },
});
const PROJECT_ID = 'project-1' as ProjectId;
const SESSION_ID = 'session-1' as SessionId;
const SESSION_ID_2 = 'session-2' as SessionId;
const AGENT_ID = 'agent-1' as AgentId;
const AGENT_ID_2 = 'agent-2' as AgentId;
const RUN_ID = 'run-1' as ProviderRunId;
const PLAN_ID = 'plan-1' as PlanId;
const NOW = '2026-05-28T00:00:00.000Z' as IsoDateTime;

function buildWorkspace(overrides: Partial<Workspace> = {}): Workspace {
  return {
    id: WS_ID,
    name: 'ws',
    slug: 'ws',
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
    createdAt: NOW,
    updatedAt: NOW,
    lastAccessedAt: NOW,
    ...overrides,
  };
}

const buildProject = (): Project => ({
  id: PROJECT_ID,
  workspaceId: WS_ID,
  name: 'repo',
  rootPath: '/tmp/repo',
  kind: 'repo',
  overrides: buildWorkspace().overrides,
  createdAt: NOW,
  updatedAt: NOW,
});

function buildSession(overrides: Partial<Session> = {}): Session {
  return {
    id: SESSION_ID,
    workspaceId: WS_ID,
    goal: 'do a thing',
    state: { kind: 'idle', lastActivityAt: NOW },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: false },
    permissionMode: 'bypassPermissions',
    autoRun: false,
    titleUserEdited: false,
    workflowRuns: [],
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function buildAgent(overrides: Partial<Agent> & Pick<Agent, 'id'>): Agent {
  return {
    sessionId: SESSION_ID,
    ordinal: 0,
    name: 'agent 1',
    status: 'pending',
    ...overrides,
  };
}

function buildPlan(overrides: Partial<PlanWithCount> = {}): PlanWithCount {
  return {
    id: PLAN_ID,
    sessionId: SESSION_ID,
    agentId: AGENT_ID,
    title: 't',
    bodyMd: 'b',
    status: 'active',
    consumptionCount: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('store contract', () => {
  beforeEach(async () => {
    await resetStoryStore();
    useAppStore.setState({ projects: [buildProject()] });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });
  describe('integrations', () => {
    const CRED_ID = 'cred-1' as IntegrationCredentialId;

    const linearRow = (): IntegrationBinding => ({
      id: 'i-1' as IntegrationBindingId,
      workspaceId: WS_ID,
      projectId: null,
      provider: 'linear',
      config: { workspaceUrlKey: 'k', viewerUserId: 'u', viewerName: 'n' },
      credentialId: CRED_ID,
      createdAt: NOW,
      updatedAt: NOW,
    });

    it('loadIntegrations caches rows keyed by workspaceId', async () => {
      const store = useAppStore;
      const integ = linearRow();
      storySpies.listIntegrationBindingsForWorkspace.mockResolvedValueOnce([integ]);
      await store.getState().loadIntegrations(WS_ID);
      expect(store.getState().workspaceIntegrations[WS_ID]).toEqual([integ]);
    });

    it('loadIntegrationCredentials caches the global keys and how many projects hold each', async () => {
      const store = useAppStore;
      const credential: IntegrationCredential = {
        id: CRED_ID,
        provider: 'linear',
        label: 'tester',
        account: 'linear.app/org',
        createdAt: NOW,
        updatedAt: NOW,
      };
      storySpies.listIntegrationCredentials.mockResolvedValueOnce([credential]);
      storySpies.countWorkspacesPerIntegrationCredential.mockResolvedValueOnce({ [CRED_ID]: 2 });

      await store.getState().loadIntegrationCredentials();

      expect(store.getState().integrationCredentials).toEqual([credential]);
      expect(store.getState().integrationCredentialUsage).toEqual({ [CRED_ID]: 2 });
    });

    it('disconnectIntegration drops the workspace row and never touches the key', async () => {
      const store = useAppStore;
      store.setState({ workspaceIntegrations: { [WS_ID]: [linearRow()] } });

      await store.getState().disconnectIntegration({ workspaceId: WS_ID, provider: 'linear' });

      expect(storySpies.deleteIntegrationBindingsForProvider).toHaveBeenCalledWith(
        expect.objectContaining({ workspaceId: WS_ID, provider: 'linear' }),
      );
      expect(storySpies.deleteIntegrationCredential).not.toHaveBeenCalled();
      expect(store.getState().workspaceIntegrations[WS_ID]).toEqual([]);
    });

    it('disconnectIntegration leaves the other providers of the workspace alone', async () => {
      const store = useAppStore;
      const sentry: IntegrationBinding = {
        id: 'sentry-1' as IntegrationBindingId,
        workspaceId: WS_ID,
        projectId: null,
        provider: 'sentry',
        config: { org: 'goodboy', project: 'desktop' },
        credentialId: 'cred-sentry' as IntegrationCredentialId,
        createdAt: NOW,
        updatedAt: NOW,
      };
      const linear = linearRow();
      store.setState({ workspaceIntegrations: { [WS_ID]: [linear, sentry] } });

      await store.getState().disconnectIntegration({ workspaceId: WS_ID, provider: 'sentry' });

      expect(store.getState().workspaceIntegrations[WS_ID]).toEqual([linear]);
    });

    it('forgetIntegrationCredential refuses while another project still holds the key', async () => {
      const store = useAppStore;
      store.setState({ integrationCredentialUsage: { [CRED_ID]: 1 } });

      await expect(
        store.getState().forgetIntegrationCredential({ credentialId: CRED_ID }),
      ).rejects.toThrow(/still uses this key/);

      expect(storySpies.deleteIntegrationCredential).not.toHaveBeenCalled();
    });

    it('forgetIntegrationCredential removes the row and the secret once nothing references it', async () => {
      const store = useAppStore;
      const credential: IntegrationCredential = {
        id: CRED_ID,
        provider: 'linear',
        label: 'tester',
        account: 'linear.app/org',
        createdAt: NOW,
        updatedAt: NOW,
      };
      store.setState({ integrationCredentials: [credential], integrationCredentialUsage: {} });

      await store.getState().forgetIntegrationCredential({ credentialId: CRED_ID });

      expect(storySpies.deleteIntegrationCredential).toHaveBeenCalledWith(
        expect.anything(),
        CRED_ID,
      );
      expect(store.getState().integrationCredentials).toEqual([]);
    });

    describe('refreshViewerIdentity', () => {
      const legacy: IntegrationBinding = {
        id: brandId<IntegrationBindingId>({ value: 'gl-legacy' }),
        workspaceId: WS_ID,
        projectId: null,
        provider: 'gitlab',
        config: { userName: 'Harborline Dev', userId: '3', host: 'https://gitlab.com' },
        credentialId: CRED_ID,
        createdAt: NOW,
        updatedAt: NOW,
      };

      const PROOF = {
        user: { id: 3, username: 'nadia-p', name: 'Harborline Dev' },
        scopes: ['read_api'],
        expiresAt: '2027-03-01',
        projectCount: 1,
        knownProject: null,
        issueCount: 0,
        issues: [],
      };

      type UsernameParams = {
        readonly binding: IntegrationBinding | undefined;
      };

      const usernameOf = ({ binding }: UsernameParams): string | undefined =>
        binding?.provider === 'gitlab' ? binding.config.username : undefined;

      it('fills the username of a connection made before it was stored, with no token sent', async () => {
        const store = useAppStore;
        storySpies.getIntegrationBinding.mockResolvedValueOnce(legacy);
        store.setState({ workspaceIntegrations: { [WS_ID]: [legacy] } });
        stubStoryInvoke({ gitlab_token_proof: PROOF });

        const outcomes = await store.getState().refreshViewerIdentity({ workspaceId: WS_ID });

        expect(outcomes).toEqual(['refreshed']);
        expect(storySpies.tauriInvoke).toHaveBeenCalledWith('gitlab_token_proof', {
          credentialId: CRED_ID,
          host: 'https://gitlab.com',
          token: null,
          projectPath: null,
        });
        const gitlab = store.getState().workspaceIntegrations[WS_ID]?.[0];
        expect(gitlab?.id).toBe('gl-legacy');
        expect(usernameOf({ binding: gitlab })).toBe('nadia-p');
        expect(gitlab?.config).toMatchObject({ scopes: ['read_api'], endsAt: '2027-03-01' });
      });

      it('leaves the connection as it was when the host refuses, so the reconnect line stays', async () => {
        const store = useAppStore;
        store.setState({ workspaceIntegrations: { [WS_ID]: [legacy] } });
        stubStoryInvoke({
          gitlab_token_proof: () => {
            throw new Error('401');
          },
        });

        const outcomes = await store.getState().refreshViewerIdentity({ workspaceId: WS_ID });

        expect(outcomes).toEqual(['failed']);
        expect(storySpies.upsertIntegrationBinding).not.toHaveBeenCalled();
        expect(store.getState().workspaceIntegrations[WS_ID]?.[0]).toEqual(legacy);
      });

      it('retries from the Reconnect line and fills the username the second time', async () => {
        const store = useAppStore;
        storySpies.getIntegrationBinding.mockResolvedValueOnce(legacy);
        store.setState({ workspaceIntegrations: { [WS_ID]: [legacy] } });
        const answers = [Promise.reject(new Error('offline')), Promise.resolve(PROOF)];
        stubStoryInvoke({ gitlab_token_proof: () => answers.shift() });

        expect(await store.getState().refreshViewerIdentity({ workspaceId: WS_ID })).toEqual([
          'failed',
        ]);
        expect(await store.getState().refreshViewerIdentity({ workspaceId: WS_ID })).toEqual([
          'refreshed',
        ]);
        expect(usernameOf({ binding: store.getState().workspaceIntegrations[WS_ID]?.[0] })).toBe(
          'nadia-p',
        );
      });

      it('does not call the host for a connection that already has its username and its rights', async () => {
        const store = useAppStore;
        const complete: IntegrationBinding = {
          ...legacy,
          config: {
            userName: 'Robin Hale',
            userId: '9',
            username: 'robin',
            host: 'https://gitlab.com',
            scopes: ['read_api'],
          },
        };
        store.setState({ workspaceIntegrations: { [WS_ID]: [complete] } });

        expect(await store.getState().refreshViewerIdentity({ workspaceId: WS_ID })).toEqual([]);
        expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith(
          'gitlab_token_proof',
          expect.anything(),
        );
      });

      it('writes nothing when the host does not say what the token may do', async () => {
        const store = useAppStore;
        const named: IntegrationBinding = {
          ...legacy,
          config: {
            userName: 'Harborline Dev',
            userId: '3',
            username: 'nadia-p',
            host: 'https://gitlab.com',
          },
        };
        store.setState({ workspaceIntegrations: { [WS_ID]: [named] } });
        stubStoryInvoke({ gitlab_token_proof: { ...PROOF, scopes: null, expiresAt: null } });

        expect(await store.getState().refreshViewerIdentity({ workspaceId: WS_ID })).toEqual([
          'refreshed',
        ]);
        expect(storySpies.upsertIntegrationBinding).not.toHaveBeenCalled();
      });
    });

    it('updateSlackConfig persists settings and refreshes the cached binding', async () => {
      const store = useAppStore;
      const existing: IntegrationBinding = {
        id: 'sl-settings' as IntegrationBindingId,
        workspaceId: WS_ID,
        projectId: null,
        provider: 'slack',
        config: slackConfig({ teamId: 'T01', teamName: 'Acme', userId: 'U09' }),
        credentialId: CRED_ID,
        createdAt: '2026-01-01T00:00:00.000Z' as IsoDateTime,
        updatedAt: '2026-01-01T00:00:00.000Z' as IsoDateTime,
      };
      const config = {
        ...existing.config,
        followedChannels: [{ id: 'C1', name: 'payments' }],
      };
      store.setState({ workspaceIntegrations: { [WS_ID]: [existing] } });

      await store.getState().updateSlackConfig({
        workspaceId: WS_ID,
        update: ({ config: latest }) => ({ ...latest, followedChannels: config.followedChannels }),
      });

      expect(storySpies.upsertIntegrationBinding).toHaveBeenCalledWith(
        expect.objectContaining({ binding: expect.objectContaining({ config }) }),
      );
      expect(store.getState().workspaceIntegrations[WS_ID]?.[0]?.config).toEqual(config);
    });

    it('updateSlackConfig queues two quick changes so the second keeps the first', async () => {
      const store = useAppStore;
      const existing: IntegrationBinding = {
        id: brandId<IntegrationBindingId>({ value: 'sl-queued' }),
        workspaceId: WS_ID,
        projectId: null,
        provider: 'slack',
        config: slackConfig({ teamId: 'T01', teamName: 'Acme', userId: 'U09' }),
        credentialId: CRED_ID,
        createdAt: brandId<IsoDateTime>({ value: '2026-01-01T00:00:00.000Z' }),
        updatedAt: brandId<IsoDateTime>({ value: '2026-01-01T00:00:00.000Z' }),
      };
      store.setState({ workspaceIntegrations: { [WS_ID]: [existing] } });
      let finishFirst: () => void = () => undefined;
      storySpies.upsertIntegrationBinding.mockImplementationOnce(
        () =>
          new Promise<undefined>((resolve) => {
            finishFirst = () => resolve(undefined);
          }),
      );

      const first = store.getState().updateSlackConfig({
        workspaceId: WS_ID,
        update: ({ config }) => ({ ...config, includePrivate: true }),
      });
      const second = store.getState().updateSlackConfig({
        workspaceId: WS_ID,
        update: ({ config }) => ({
          ...config,
          agentPolicy: { ...config.agentPolicy, reply: 'never' },
        }),
      });
      await vi.waitFor(() => expect(storySpies.upsertIntegrationBinding).toHaveBeenCalledOnce());
      finishFirst();
      await Promise.all([first, second]);

      const saved = store.getState().workspaceIntegrations[WS_ID]?.[0]?.config;
      expect(saved).toMatchObject({ includePrivate: true, agentPolicy: { reply: 'never' } });
    });

    it('updateSlackConfig keeps the old config and rejects when the write fails', async () => {
      const store = useAppStore;
      const existing: IntegrationBinding = {
        id: brandId<IntegrationBindingId>({ value: 'sl-failed' }),
        workspaceId: WS_ID,
        projectId: null,
        provider: 'slack',
        config: slackConfig({ teamId: 'T01', teamName: 'Acme', userId: 'U09' }),
        credentialId: CRED_ID,
        createdAt: brandId<IsoDateTime>({ value: '2026-01-01T00:00:00.000Z' }),
        updatedAt: brandId<IsoDateTime>({ value: '2026-01-01T00:00:00.000Z' }),
      };
      store.setState({ workspaceIntegrations: { [WS_ID]: [existing] } });
      storySpies.upsertIntegrationBinding.mockRejectedValueOnce(new Error('database is locked'));

      await expect(
        store.getState().updateSlackConfig({
          workspaceId: WS_ID,
          update: ({ config }) => ({ ...config, includePrivate: true }),
        }),
      ).rejects.toThrow('database is locked');

      expect(store.getState().workspaceIntegrations[WS_ID]?.[0]).toEqual(existing);
    });
  });
});
