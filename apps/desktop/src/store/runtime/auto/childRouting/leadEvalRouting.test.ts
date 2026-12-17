// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { leadEvalStatusOf, type LeadEvalTag } from '@goodboy/core/auto/lead-eval';
import { getCapabilities, MODEL_CATALOGS } from '@goodboy/core/providers';
import type { AutoDelegationRole } from '@goodboy/core/auto';
import {
  DEFAULT_WORKFLOW_RULES,
  PROVIDER_IDS,
  type ProviderId,
  type WorkflowRules,
} from '@goodboy/types';
import { EMPTY_OVERRIDES, aSession, aWorkspace } from '@goodboy/types/testing';
import type { ProviderDisplayInfo } from '../../../../features/providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import type { RoutingOutcome, RoutingRequest } from '../ports';
import { resolveChildRouting } from './resolveChildRouting';

const WORKSPACE = aWorkspace({ name: 'Harborline' });

const BY_ORDER: WorkflowRules = { ...DEFAULT_WORKFLOW_RULES, spreadByHeadroom: false };

const READER: AutoDelegationRole = 'scout';

const WRITER: AutoDelegationRole = 'implementer';

const providerInfo = ({ id }: { readonly id: ProviderId }): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: getCapabilities({ id }),
  connection: 'connected',
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

let useAppStore: StoryStore;

type RoutedParams = {
  readonly sessionId: RoutingRequest['sessionId'];
  readonly role: AutoDelegationRole;
  readonly fields: Record<string, unknown>;
  readonly isModelNamed?: boolean;
};

const routed = ({
  sessionId,
  role,
  fields,
  isModelNamed = false,
}: RoutedParams): Promise<RoutingOutcome> =>
  resolveChildRouting({
    state: useAppStore.getState(),
    request: {
      sessionId,
      role,
      fields,
      promptText: 'update the retry policy in ledger-core',
      isModelNamed,
    },
    nowMs: 0,
    turns: [],
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    check_provider_budget: () => ({
      remainingUsd: 100,
      pct: 1,
      exceeded: false,
      overThreshold: false,
    }),
  });
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    providers: PROVIDER_IDS.map((id) => providerInfo({ id })),
    providerLimits: {},
    providerStrikes: {},
  });
});

type ExpectFailingParams = {
  readonly id: string;
  readonly tag: LeadEvalTag;
  readonly failures: ReadonlyArray<string>;
};

const expectFailingUntil = ({ id, tag, failures }: ExpectFailingParams): void => {
  const status = leadEvalStatusOf({ tag, failures });

  expect(status === 'expected-fail', `${id} passes now: remove its ${tag} tag`).toBe(true);
};

describe('every provider the app knows resolves a reader and a writer child', () => {
  it('resolves ready on the provider itself for each provider id, as v3 asks', async () => {
    const failures: string[] = [];
    for (const provider of PROVIDER_IDS) {
      const session = aSession({
        workspaceId: WORKSPACE.id,
        providerPreference: {
          defaultProvider: provider,
          allowTurnOverride: true,
          enabledProviders: [provider],
        },
      });
      useAppStore.setState({
        sessions: [session],
        workspaceOverrides: {
          [WORKSPACE.id]: {
            ...EMPTY_OVERRIDES,
            defaultProviderId: provider,
            workflowRules: BY_ORDER,
            providerPool: PROVIDER_IDS.map((id) => ({
              id,
              state: id === provider ? ('on' as const) : ('off' as const),
            })),
          },
        },
      });
      for (const role of [READER, WRITER]) {
        const outcome = await routed({ sessionId: session.id, role, fields: { provider } });
        if (outcome.kind === 'blocked') {
          failures.push(`${provider} ${role}: ${outcome.code}`);
          continue;
        }
        if (outcome.provider !== provider) {
          failures.push(`${provider} ${role}: moved to ${outcome.provider}`);
        }
      }
    }
    expectFailingUntil({ id: 'providers-every-id', tag: 'v3-u2', failures });
    expect(failures.length).toBeGreaterThan(0);
  });
});

describe('a model named as the Lead model menu prints it, on a backup provider', () => {
  const CODEX_SESSION = aSession({
    workspaceId: WORKSPACE.id,
    providerPreference: {
      defaultProvider: 'codex',
      allowTurnOverride: true,
      enabledProviders: ['anthropic', 'codex'],
    },
  });

  beforeEach(() => {
    useAppStore.setState({
      sessions: [CODEX_SESSION],
      workspaceOverrides: {
        [WORKSPACE.id]: {
          ...EMPTY_OVERRIDES,
          defaultProviderId: 'codex',
          workflowRules: BY_ORDER,
          providerPool: [
            { id: 'codex', state: 'on' },
            { id: 'anthropic', state: 'backup' },
          ],
        },
      },
    });
  });

  it('runs on the model the menu line names, for every Claude model of the catalog', async () => {
    const control = await routed({
      sessionId: CODEX_SESSION.id,
      role: 'reviewer',
      fields: { model: 'Sonnet 5.5' },
      isModelNamed: true,
    });

    expect(control).toMatchObject({ kind: 'ready', provider: 'anthropic', model: 'sonnet-5.5' });
    const failures: string[] = [];
    for (const model of MODEL_CATALOGS.anthropic) {
      const asked = `${model.label} on Claude`;
      const outcome = await routed({
        sessionId: CODEX_SESSION.id,
        role: 'reviewer',
        fields: { model: asked },
        isModelNamed: true,
      });
      if (outcome.kind === 'blocked') {
        failures.push(`${asked}: ${outcome.code}`);
        continue;
      }
      if (outcome.provider !== 'anthropic' || outcome.model !== model.key) {
        failures.push(`${asked}: ran on ${outcome.provider} ${outcome.model}`);
      }
    }
    expectFailingUntil({ id: 'named-model-menu-spelling', tag: 'v3-u6', failures });
  });
});
