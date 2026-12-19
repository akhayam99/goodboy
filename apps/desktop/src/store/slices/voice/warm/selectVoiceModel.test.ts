vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../test/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../test/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../test/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../test/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderId, ProviderLimits, ProviderPolicy } from '@goodboy/types';
import { EMPTY_OVERRIDES, aSession, aWorkspace } from '@goodboy/types/testing';
import type { ProviderDisplayInfo } from '../../../../features/providers/providers';
import { selectTaskModel } from '../../../runtime/models/selectTaskModel';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../test/storyHarness';
import { selectVoiceModel } from './selectVoiceModel';

let store: StoryStore;

const WORKSPACE = aWorkspace({ name: 'Northwind' });
const SESSION = aSession({
  workspaceId: WORKSPACE.id,
  providerPreference: { defaultProvider: 'codex', allowTurnOverride: true },
});

type ProviderParams = {
  readonly id: ProviderId;
};

const connectedProvider = ({ id }: ProviderParams): ProviderDisplayInfo => ({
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

const CODEX_FIRST: ProviderPolicy = [
  { id: 'codex', state: 'on' },
  { id: 'anthropic', state: 'on' },
];

const ANTHROPIC_OFF: ProviderPolicy = [
  { id: 'codex', state: 'on' },
  { id: 'anthropic', state: 'off' },
];

const ANTHROPIC_LIMIT: Partial<Record<ProviderId, ProviderLimits>> = JSON.parse(
  JSON.stringify({
    anthropic: {
      providerId: 'anthropic',
      plan: null,
      status: 'reached',
      windows: [
        {
          kind: 'fiveHour',
          model: null,
          status: 'reached',
          usedFraction: 1,
          resetsAt: new Date(Date.now() + 3_600_000).toISOString(),
        },
      ],
      observedAt: new Date().toISOString(),
    },
  }),
);

type SeedParams = {
  readonly policy?: ProviderPolicy;
  readonly connected?: ReadonlyArray<ProviderId>;
  readonly taskModels?: typeof EMPTY_OVERRIDES.taskModels;
  readonly limits?: Partial<Record<ProviderId, ProviderLimits>>;
  readonly cooldowns?: Partial<Record<ProviderId, number>>;
};

const seed = ({
  policy = CODEX_FIRST,
  connected = ['anthropic', 'codex'],
  taskModels = null,
  limits = {},
  cooldowns = {},
}: SeedParams) =>
  store.setState({
    workspaces: [WORKSPACE],
    sessions: [SESSION],
    providers: connected.map((id) => connectedProvider({ id })),
    providerLimits: limits,
    providerCooldowns: cooldowns,
    workspaceOverrides: {
      [WORKSPACE.id]: { ...EMPTY_OVERRIDES, providerPool: policy, taskModels },
    },
  });

const voiceModel = () => selectVoiceModel({ state: store.getState(), sessionId: SESSION.id });

const autoModel = () =>
  selectTaskModel({
    state: store.getState(),
    sessionId: SESSION.id,
    task: 'voice_coordinator',
  });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('selectVoiceModel', () => {
  it('moves an Auto voice model from a tilted codex to the provider with a warm process', () => {
    seed({});

    expect(autoModel().providerId).toBe('codex');
    expect(voiceModel()).toMatchObject({ providerId: 'anthropic' });
  });

  it('keeps the Auto pick when the warm provider is cooling down', () => {
    seed({ cooldowns: { anthropic: Date.now() + 60_000 } });

    expect(voiceModel()).toEqual(autoModel());
  });

  it('keeps the Auto pick when the warm provider is at its limit', () => {
    seed({ limits: ANTHROPIC_LIMIT });

    expect(voiceModel()).toEqual(autoModel());
  });

  it('keeps the Auto pick when the warm provider is switched off', () => {
    seed({ policy: ANTHROPIC_OFF });

    expect(voiceModel()).toEqual(autoModel());
  });

  it('keeps the Auto pick when the warm provider is not connected', () => {
    seed({ connected: ['codex'] });

    expect(voiceModel()).toMatchObject({ providerId: 'codex' });
    expect(voiceModel()).toEqual(autoModel());
  });

  it('always uses the model the user pinned for voice', () => {
    seed({ taskModels: { voice_coordinator: { providerId: 'codex', model: 'gpt-6.2-sol' } } });

    expect(voiceModel()).toMatchObject({ providerId: 'codex', model: 'gpt-6.2-sol' });
  });

  it('stays on the warm provider when Auto already picks it', () => {
    seed({
      policy: [
        { id: 'anthropic', state: 'on' },
        { id: 'codex', state: 'on' },
      ],
    });

    expect(voiceModel()).toEqual(autoModel());
    expect(voiceModel().providerId).toBe('anthropic');
  });
});
