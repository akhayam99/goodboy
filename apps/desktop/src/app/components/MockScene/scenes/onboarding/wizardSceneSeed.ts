import type { InvokeArgs } from '@tauri-apps/api/core';
import { mockWindows } from '@tauri-apps/api/mocks';
import {
  brandId,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type Project,
  type ProjectId,
  type ProviderId,
  type ProviderLimits,
  type Workspace,
  type WorkspaceId,
} from '@goodboy/types';
import {
  buildProviderList,
  type AuthState,
  type ProviderStatus,
  type ProviderStatuses,
} from '../../../../../features/providers/providers';
import { storyIssuesOf } from '../story/storyIssues';
import { SETTING_NEW_PROJECT_PARENT } from '../../../../../features/settings/settings';
import {
  IDLE_CONNECT,
  INITIAL_CONNECT_MAP,
  type ProviderConnectState,
} from '../../../../../store/slices/providers/types';
import { useAppStore } from '../../../../../store';
import type { AppStore } from '../../../../../store/store';
import { sceneClock } from '../../sceneClock';
import { installSceneDatabase } from '../sceneDatabase';
import {
  SCENE_CODE_FOLDERS,
  SCENE_MANY_CODE_FOLDERS,
  SCENE_NO_CODE_FOLDERS,
  setupSceneAnswer,
} from './setupSceneAnswer';
import { startSampleScout } from './startSampleScout';
import { sampleScoutRuns } from './sampleScoutRuns';

export type WizardSceneAgents =
  'looking' | 'ready' | 'several' | 'signin' | 'none' | 'error' | 'outdated';

export type WizardSceneCode = 'found' | 'many' | 'nothing';

export type WizardSceneWorkspace = 'none' | 'repo' | 'folder';

export const WIZARD_SCENE_AGENTS: ReadonlyArray<WizardSceneAgents> = [
  'looking',
  'ready',
  'several',
  'signin',
  'none',
  'error',
  'outdated',
];

export const WIZARD_SCENE_CODE: ReadonlyArray<WizardSceneCode> = ['found', 'many', 'nothing'];

export const WIZARD_SCENE_WORKSPACES: ReadonlyArray<WizardSceneWorkspace> = [
  'none',
  'repo',
  'folder',
];

export const SETTLED_MOTION =
  '*, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; transition: none !important; }';

const clock = sceneClock({ anchor: '2026-10-17T09:00:00.000Z' });
const NOW = clock.iso({ at: '2026-10-17T09:00:00.000Z' });

const CODE = '/mock/Code';

const OVERRIDES = {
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
};

const ACME_WEB: Workspace = {
  id: brandId<WorkspaceId>({ value: 'mock-workspace-acme-web' }),
  name: 'Acme web',
  slug: 'acme-web',
  overrides: OVERRIDES,
  createdAt: NOW,
  updatedAt: NOW,
};

const ACME_DOCS: Workspace = {
  ...ACME_WEB,
  id: brandId<WorkspaceId>({ value: 'mock-workspace-acme-docs' }),
  name: 'Acme docs',
  slug: 'acme-docs',
};

const ACME_WEB_FOLDER: Project = {
  id: brandId<ProjectId>({ value: 'mock-project-acme-web' }),
  workspaceId: ACME_WEB.id,
  name: 'acme-web',
  rootPath: `${CODE}/acme-web`,
  kind: 'repo',
  baseBranch: 'main',
  overrides: OVERRIDES,
  createdAt: NOW,
  updatedAt: NOW,
};

const ACME_DOCS_FOLDER: Project = {
  ...ACME_WEB_FOLDER,
  id: brandId<ProjectId>({ value: 'mock-project-acme-docs' }),
  workspaceId: ACME_DOCS.id,
  name: 'acme-docs',
  rootPath: `${CODE}/acme-docs`,
  kind: 'folder',
  baseBranch: null,
};

const LINEAR_BINDING: IntegrationBinding = {
  id: brandId<IntegrationBindingId>({ value: 'mock-binding-acme-linear' }),
  workspaceId: ACME_WEB.id,
  projectId: null,
  credentialId: brandId<IntegrationCredentialId>({ value: 'mock-credential-acme-linear' }),
  provider: 'linear',
  config: {
    workspaceUrlKey: 'harborline',
    viewerUserId: 'mock-linear-dana',
    viewerName: 'Dana R.',
  },
  createdAt: NOW,
  updatedAt: NOW,
};

type StatusParams = {
  readonly id: string;
  readonly binary: string;
  readonly version?: string;
  readonly error?: string;
  readonly errorKind?: ProviderStatus['errorKind'];
};

const status = ({ id, binary, version, error, errorKind }: StatusParams): ProviderStatus => ({
  id,
  binary,
  available: version !== undefined,
  version: version ?? null,
  error: error ?? null,
  errorKind: errorKind ?? null,
});

const missing = ({ id, binary }: StatusParams): ProviderStatus =>
  status({ id, binary, error: 'not found', errorKind: 'notFound' });

const CLAUDE_READY = status({
  id: 'anthropic',
  binary: 'claude',
  version: '2.1.321 (Claude Code)',
});
const CODEX_FOUND = status({ id: 'codex', binary: 'codex', version: 'codex-cli 0.171.0' });

type Agents = {
  readonly statuses: ProviderStatuses;
  readonly auth: Partial<Record<ProviderId, AuthState>>;
};

const SIGNED_IN: AuthState = {
  state: 'connected',
  identity: 'dana@harborline.dev',
  plan: 'max',
};
const SIGNED_OUT: AuthState = { state: 'disconnected', identity: null };

const NO_API: Pick<ProviderStatuses, 'opencode' | 'openrouter' | 'moonshot' | 'custom' | 'acp'> = {
  opencode: missing({ id: 'opencode', binary: 'opencode' }),
  openrouter: missing({ id: 'openrouter', binary: 'opencode' }),
  moonshot: missing({ id: 'moonshot', binary: 'opencode' }),
  custom: missing({ id: 'custom', binary: 'opencode' }),
  acp: missing({ id: 'acp', binary: 'goodboy-acp' }),
};

const BASE_AGENTS: Agents = {
  statuses: {
    anthropic: CLAUDE_READY,
    codex: CODEX_FOUND,
    cursor: missing({ id: 'cursor', binary: 'cursor-agent' }),
    gemini: missing({ id: 'gemini', binary: 'agy' }),
    copilot: missing({ id: 'copilot', binary: 'copilot' }),
    ...NO_API,
  },
  auth: { anthropic: SIGNED_IN, codex: SIGNED_OUT },
};

type AgentsParams = {
  readonly agents: WizardSceneAgents;
};

const agentsFor = ({ agents }: AgentsParams): Agents => {
  if (agents === 'none') {
    return {
      statuses: {
        ...BASE_AGENTS.statuses,
        anthropic: missing({ id: 'anthropic', binary: 'claude' }),
        codex: missing({ id: 'codex', binary: 'codex' }),
      },
      auth: {},
    };
  }
  if (agents === 'several') {
    return {
      statuses: {
        ...BASE_AGENTS.statuses,
        cursor: status({ id: 'cursor', binary: 'cursor-agent', version: '2026.10.09' }),
      },
      auth: {
        anthropic: SIGNED_IN,
        codex: { state: 'connected', identity: 'dana@harborline.dev', plan: 'plus' },
        cursor: { state: 'connected', identity: 'dana@harborline.dev', plan: 'pro' },
      },
    };
  }
  if (agents === 'signin') {
    return {
      statuses: {
        ...BASE_AGENTS.statuses,
        anthropic: missing({ id: 'anthropic', binary: 'claude' }),
      },
      auth: { codex: SIGNED_OUT },
    };
  }
  if (agents === 'error') {
    return {
      statuses: {
        ...BASE_AGENTS.statuses,
        anthropic: missing({ id: 'anthropic', binary: 'claude' }),
        codex: status({
          id: 'codex',
          binary: 'codex',
          error: 'error: config.toml line 12: expected a value after "model ="',
          errorKind: 'exit',
        }),
      },
      auth: {},
    };
  }
  if (agents === 'outdated') {
    return {
      statuses: {
        ...BASE_AGENTS.statuses,
        anthropic: status({ id: 'anthropic', binary: 'claude', version: '2.1.37 (Claude Code)' }),
      },
      auth: {
        anthropic: {
          state: 'unknown',
          identity: null,
          verified: false,
          reason: { kind: 'cli_too_old', version: '2.1.37', minimum: '2.1.41' },
        },
        codex: SIGNED_OUT,
      },
    };
  }
  return BASE_AGENTS;
};

type Seeded = {
  readonly workspace: Workspace | null;
  readonly folders: ReadonlyArray<Project>;
};

const SEEDED: Readonly<Record<WizardSceneWorkspace, Seeded>> = {
  none: { workspace: null, folders: [] },
  repo: { workspace: ACME_WEB, folders: [ACME_WEB_FOLDER] },
  folder: { workspace: ACME_DOCS, folders: [ACME_DOCS_FOLDER] },
};

type AnswerParams = {
  readonly command: string;
  readonly payload: InvokeArgs | undefined;
};

type LimitParams = {
  readonly providerId: ProviderId;
  readonly used: number;
};

const weekOf = ({ providerId, used }: LimitParams): ProviderLimits => ({
  providerId,
  plan: null,
  status: 'ok',
  observedAt: NOW,
  windows: [{ kind: 'weekly', model: null, status: 'ok', usedFraction: used, resetsAt: null }],
});

const SEVERAL_LIMITS = {
  anthropic: weekOf({ providerId: 'anthropic', used: 0.62 }),
  codex: weekOf({ providerId: 'codex', used: 0.34 }),
};

type SeedParams = AgentsParams & {
  readonly ws: WizardSceneWorkspace;
  readonly code?: WizardSceneCode;
  readonly hasLinear: boolean;
  readonly hasGithub?: boolean;
  readonly answer?: (params: AnswerParams) => unknown;
};

const WITH_GITHUB = {
  githubStatus: { mode: 'gh-cli', available: true, user: 'dana-r', scopes: ['repo'] },
} satisfies Partial<AppStore>;

const WITHOUT_GITHUB = {
  githubStatus: null,
  githubWorkspaceStatus: {},
  refreshGithubConnection: (async ({ workspaceId }) => {
    if (workspaceId === null) {
      return;
    }
    useAppStore.setState((state) => ({
      githubWorkspaceStatus: { ...state.githubWorkspaceStatus, [workspaceId]: null },
    }));
  }) satisfies AppStore['refreshGithubConnection'],
} satisfies Partial<AppStore>;

const CODE_ANSWER: Readonly<Record<WizardSceneCode, unknown>> = {
  found: SCENE_CODE_FOLDERS,
  many: SCENE_MANY_CODE_FOLDERS,
  nothing: SCENE_NO_CODE_FOLDERS,
};

type WizardAnswerParams = {
  readonly code: WizardSceneCode;
};

const wizardAnswerOf =
  ({ code }: WizardAnswerParams) =>
  ({ command, payload }: AnswerParams): unknown => {
    switch (command) {
      case 'find_code_folders':
        return CODE_ANSWER[code];
      case 'worktree_remote_url':
        return 'git@github.com:harborline/payments-api.git';
      case 'linear_fetch_assigned_issues':
        return storyIssuesOf();
      default:
        return setupSceneAnswer({ command, payload });
    }
  };

type SceneConnectParams = {
  readonly detected: Agents;
};

type ShowParams = {
  readonly next: Partial<ProviderConnectState>;
};

const CONNECT_BEAT_MS = 400;

const CLI_VERSION = '1.0.0';

const connectSceneAgent =
  ({ detected }: SceneConnectParams): AppStore['connectProvider'] =>
  async (providerId) => {
    const show = ({ next }: ShowParams): void =>
      useAppStore.setState((state) => ({
        providerConnect: {
          ...state.providerConnect,
          [providerId]: { ...IDLE_CONNECT, ...next },
        },
      }));
    const found = detected.statuses[providerId];
    show({
      next: { phase: 'working', step: found?.available === true ? 'login' : 'install' },
    });
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, CONNECT_BEAT_MS);
    });
    const statuses: ProviderStatuses = {
      ...detected.statuses,
      [providerId]:
        found?.available === true
          ? found
          : status({ id: providerId, binary: found?.binary ?? providerId, version: CLI_VERSION }),
    };
    const authResults = { ...useAppStore.getState().authResults, [providerId]: SIGNED_IN };
    useAppStore.setState({
      authResults,
      providers: buildProviderList(statuses, authResults, new Set()),
    });
    show({ next: { phase: 'success', step: 'login', identity: SIGNED_IN.identity } });
  };

export const seedWizardScene = ({
  agents,
  ws,
  code = 'found',
  hasLinear,
  hasGithub = true,
  answer = wizardAnswerOf({ code }),
}: SeedParams): Seeded => {
  sampleScoutRuns.cancel();
  const detected = agentsFor({ agents });
  const seeded = SEEDED[ws];
  const { workspace } = seeded;
  installSceneDatabase({ fallback: answer });
  mockWindows('main');
  useAppStore.setState({
    hydrated: true,
    workspaces: workspace === null ? [] : [workspace],
    currentWorkspaceId: workspace?.id ?? null,
    projects: seeded.folders,
    workspaceIntegrations:
      workspace === null ? {} : { [workspace.id]: hasLinear ? [LINEAR_BINDING] : [] },
    workspaceOverrides: {},
    settings: { ...useAppStore.getState().settings, [SETTING_NEW_PROJECT_PARENT]: CODE },
    ...(hasGithub ? WITH_GITHUB : WITHOUT_GITHUB),
    providerLimits: agents === 'several' ? SEVERAL_LIMITS : {},
    providerStatus: agents === 'looking' ? null : detected.statuses.anthropic,
    codexStatus: detected.statuses.codex,
    cursorStatus: detected.statuses.cursor,
    geminiStatus: detected.statuses.gemini,
    authResults: detected.auth,
    providers: buildProviderList(detected.statuses, detected.auth, new Set()),
    providerConnect:
      agents === 'signin'
        ? {
            ...INITIAL_CONNECT_MAP,
            codex: {
              ...IDLE_CONNECT,
              phase: 'working',
              step: 'login',
              command: 'codex login',
              authUrl: 'https://example.invalid/codex/sign-in',
            },
          }
        : INITIAL_CONNECT_MAP,
    probeAgent:
      agents === 'looking' ? () => new Promise<void>(() => undefined) : async () => undefined,
    refreshProviders: async () => undefined,
    connectProvider: connectSceneAgent({ detected }),
    cancelProviderConnect: async () => undefined,
    refreshGithubStatus: async () => undefined,
    setCurrentWorkspace: (async ({ id }) =>
      useAppStore.setState({ currentWorkspaceId: id })) satisfies AppStore['setCurrentWorkspace'],
    startSessionFromDraft: startSampleScout,
    openSessionDraft: () => {
      const state = useAppStore.getState();
      const workspaceId = state.currentWorkspaceId;
      if (workspaceId === null) {
        return;
      }
      const goal = state.sessionDrafts[workspaceId]?.workflowGoal ?? '';
      void startSampleScout({
        workspaceId,
        start: { kind: 'scout', agentKind: 'scout', focus: goal, prompt: goal, routing: null },
      });
    },
  });
  return seeded;
};
