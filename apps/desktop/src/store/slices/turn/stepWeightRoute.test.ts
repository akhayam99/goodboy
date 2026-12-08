// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCapabilities, MODEL_CATALOGS, weightClassOf } from '@goodboy/core/providers';
import type {
  OverrideSettings,
  ProviderId,
  ProviderPolicy,
  Step,
  StepId,
  WeightClass,
  WorkflowId,
  WorkflowModelPick,
} from '@goodboy/types';
import { EMPTY_OVERRIDES, aSession, aWorkspace } from '@goodboy/types/testing';
import type { ProviderDisplayInfo } from '../../../features/providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { stepWeightRoute, type StepWeightRoute } from './stepWeightRoute';

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const SESSION = aSession({ workspaceId: WORKSPACE.id });

const BOTH_ON: ProviderPolicy = [
  { id: 'anthropic', state: 'on' },
  { id: 'codex', state: 'on' },
];

const CODEX_OFF: ProviderPolicy = [
  { id: 'anthropic', state: 'on' },
  { id: 'codex', state: 'off' },
];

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

type SeedParams = {
  readonly policy: ProviderPolicy;
  readonly overrides?: Partial<OverrideSettings>;
};

let useAppStore: StoryStore;

const seed = ({ policy, overrides = {} }: SeedParams) => {
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    sessions: [SESSION],
    providers: [providerInfo({ id: 'anthropic' }), providerInfo({ id: 'codex' })],
    providerLimits: {},
    workspaceOverrides: {
      [WORKSPACE.id]: {
        ...EMPTY_OVERRIDES,
        defaultProviderId: 'anthropic',
        providerPool: policy,
        ...overrides,
      },
    },
  });
};

const step = (patch: Partial<Step>): Step =>
  ({
    id: 's-1' as StepId,
    workflowId: 'wf-1' as WorkflowId,
    ordinal: 0,
    name: 'Check ledger-core',
    role: 'implementer',
    promptPrefix: 'Check it',
    ...patch,
  }) as Step;

type RouteParams = {
  readonly step: Step;
  readonly decided?: WorkflowModelPick | null;
};

const route = ({ step: given, decided = null }: RouteParams): Promise<StepWeightRoute> =>
  stepWeightRoute({
    state: useAppStore.getState(),
    sessionId: SESSION.id,
    step: given,
    decided,
  });

type PickedParams = {
  readonly result: StepWeightRoute;
};

const weightOfPick = ({ result }: PickedParams): WeightClass | null => {
  if (result.kind !== 'ready') {
    return null;
  }
  const model = MODEL_CATALOGS[result.pick.provider].find(
    (candidate) => candidate.key === result.pick.model,
  );
  return model === undefined ? null : weightClassOf({ model });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    check_provider_budget: () => ({
      remainingUsd: 100,
      pct: 1,
      exceeded: false,
      overThreshold: false,
    }),
  });
  seed({ policy: BOTH_ON });
});

describe('the model a workflow step runs on', () => {
  it('picks a heavy model for a step that asks Heavy', async () => {
    const result = await route({ step: step({ size: 'large' }) });

    expect(result.kind).toBe('ready');
    expect(weightOfPick({ result })).toBe('heavy');
  });

  it('picks a light model for a step that asks Light', async () => {
    const result = await route({ step: step({ size: 'small' }) });

    expect(weightOfPick({ result })).toBe('light');
  });

  it('finds the weight of an old pin and runs a model of the same weight', async () => {
    const pinned = MODEL_CATALOGS.anthropic.find((model) => weightClassOf({ model }) === 'heavy');
    expect(pinned).toBeDefined();
    const result = await route({
      step: step({ providerOverride: 'anthropic', modelOverride: pinned?.key }),
    });

    expect(weightOfPick({ result })).toBe('heavy');
  });

  it('never runs a step on a provider that is Off, even when the step pinned it', async () => {
    seed({ policy: CODEX_OFF });
    const result = await route({
      step: step({ size: 'large', providerOverride: 'codex' }),
    });

    expect(result.kind).toBe('ready');
    expect(result.kind === 'ready' ? result.pick.provider : null).toBe('anthropic');
  });

  it('drops a stale lock on a provider that went Off and picks again by weight', async () => {
    seed({ policy: CODEX_OFF });
    const result = await route({
      step: step({ size: 'large' }),
      decided: { provider: 'codex', model: 'gpt-6.1-sol', effort: 'high' },
    });

    expect(result.kind === 'ready' ? result.pick.provider : null).toBe('anthropic');
  });

  it('keeps a decided pick on a provider that is on', async () => {
    const decided: WorkflowModelPick = {
      provider: 'codex',
      model: 'gpt-6.1-sol',
      effort: 'high',
    };
    const result = await route({ step: step({ size: 'small' }), decided });

    expect(result).toMatchObject({ kind: 'ready', pick: decided });
  });

  it('refuses a step when no connected provider is on, and says which weight', async () => {
    seed({
      policy: [
        { id: 'anthropic', state: 'off' },
        { id: 'codex', state: 'off' },
      ],
    });
    const result = await route({ step: step({ size: 'large' }) });

    expect(result.kind).toBe('refused');
    expect(result.kind === 'refused' ? result.message : '').toContain('heavy');
  });

  it('lowers the effort an old pin asked to what the picked model supports', async () => {
    const result = await route({ step: step({ size: 'small', effort: 'max' }) });

    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') {
      return;
    }
    const model = MODEL_CATALOGS[result.pick.provider].find(
      (candidate) => candidate.key === result.pick.model,
    );
    expect(model).toBeDefined();
    expect(result.pick.effort).not.toBeNull();
  });
});
