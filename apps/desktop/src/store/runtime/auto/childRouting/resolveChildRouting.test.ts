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
import { MODEL_CATALOGS, getCapabilities, modelFamily } from '@goodboy/core/providers';
import { isAutoChildProvider, type AutoDelegationRole } from '@goodboy/core/auto';
import {
  DEFAULT_WORKFLOW_RULES,
  PROVIDER_IDS,
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderId,
  type ProviderLimits,
  type WorkflowRules,
} from '@goodboy/types';
import { EMPTY_OVERRIDES, aSession, aWorkspace } from '@goodboy/types/testing';
import type { ProviderDisplayInfo } from '../../../../features/providers/providers';
import { SETTING_HIDDEN_MODELS } from '../../../../features/settings/settings';
import { formatClock } from '../../../../shared/utils/time/formatClock';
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

const SESSION = aSession({
  workspaceId: WORKSPACE.id,
  providerPreference: {
    defaultProvider: 'anthropic',
    allowTurnOverride: true,
    enabledProviders: ['anthropic', 'codex', 'cursor'],
  },
});

const BY_ORDER: WorkflowRules = { ...DEFAULT_WORKFLOW_RULES, spreadByHeadroom: false };

const BY_LOAD: WorkflowRules = { ...DEFAULT_WORKFLOW_RULES, spreadByHeadroom: true };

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

const request = (fields: Record<string, unknown>): RoutingRequest => ({
  sessionId: SESSION.id,
  role: 'implementer',
  fields,
  promptText: 'add the ledger export to ledger-core',
});

type ResolveParams = {
  readonly request: RoutingRequest;
  readonly nowMs?: number;
};

const resolveWith = ({ request: routed, nowMs = 0 }: ResolveParams): Promise<RoutingOutcome> =>
  resolveChildRouting({ state: useAppStore.getState(), request: routed, nowMs, turns: [] });

const resolve = (fields: Record<string, unknown>) => resolveWith({ request: request(fields) });

type ResolveForParams = {
  readonly role: AutoDelegationRole;
  readonly difficulty: string;
};

const resolveFor = ({ role, difficulty }: ResolveForParams) =>
  resolveWith({ request: { ...request({ difficulty }), role } });

type ReadyParams = {
  readonly outcome: RoutingOutcome;
};

const ready = ({ outcome }: ReadyParams): Extract<RoutingOutcome, { kind: 'ready' }> => {
  if (outcome.kind !== 'ready') {
    throw new Error(`expected a ready routing, got ${outcome.message}`);
  }
  return outcome;
};

type RulesParams = {
  readonly rules: WorkflowRules;
};

const useRules = ({ rules }: RulesParams) =>
  useAppStore.setState({
    workspaceOverrides: {
      [WORKSPACE.id]: { ...EMPTY_OVERRIDES, defaultProviderId: 'anthropic', workflowRules: rules },
    },
  });

const DIFFICULTIES = ['light', 'standard', 'heavy'] as const;

const CURSOR_HIDDEN = ['gpt-5.5', 'grok-4.6', 'kimi-k3', 'gemini-3.8-flash', 'haiku-5.5'];

const OWNER_HIDDEN = JSON.stringify({
  anthropic: ['opus-4.8', 'opus-4.7', 'sonnet-4.6', 'haiku-5.5', 'haiku-4.5', 'fable-5.2'],
  cursor: CURSOR_HIDDEN,
  codex: ['gpt-5.3-codex'],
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
    sessions: [SESSION],
    providers: [
      providerInfo({ id: 'anthropic' }),
      providerInfo({ id: 'codex' }),
      providerInfo({ id: 'cursor' }),
    ],
    providerLimits: {},
    providerStrikes: {},
  });
  useRules({ rules: BY_ORDER });
});

describe('the model an Auto child runs on', () => {
  it('resolves a role to a model the app can confine', async () => {
    const outcome = ready({ outcome: await resolve({}) });

    expect(isAutoChildProvider({ provider: outcome.provider, role: 'implementer' })).toBe(true);
    expect(outcome.reason.length).toBeGreaterThan(0);
  });

  it('runs the child on the model its preset step pinned', async () => {
    const pick = { provider: 'codex', model: 'gpt-5.5', effort: 'high' } as const;
    const outcome = await resolveWith({
      request: { ...request({}), stepLock: { version: 1, pick, origin: 'user' } },
    });

    expect(outcome).toMatchObject({ kind: 'ready', ...pick, source: 'pin' });
  });

  it('never hands a writing child to Cursor, which cannot be confined, even when the Lead picks it', async () => {
    for (const provider of ['cursor']) {
      const outcome = ready({
        outcome: await resolve({ provider, model: 'composer-2.5', effort: 'medium' }),
      });

      expect(isAutoChildProvider({ provider: outcome.provider, role: 'implementer' })).toBe(true);
      expect(outcome.proposal).not.toBe('kept');
      expect(outcome.source).toBe('fallback');
    }
  });

  it('keeps to the providers the workspace left on', async () => {
    useAppStore.setState({
      workspaceOverrides: {
        [WORKSPACE.id]: {
          ...EMPTY_OVERRIDES,
          defaultProviderId: 'anthropic',
          workflowRules: BY_ORDER,
          providerPool: [
            { id: 'anthropic', state: 'off' },
            { id: 'codex', state: 'on' },
            { id: 'cursor', state: 'on' },
          ],
        },
      },
    });

    const outcome = ready({
      outcome: await resolve({ provider: 'anthropic', model: 'sonnet-5.5', effort: 'medium' }),
    });

    expect(outcome.provider).toBe('codex');
    expect(outcome.cause).toBe('off');
  });

  it('blocks a writing child when only Cursor is connected, and says why', async () => {
    useAppStore.setState({ providers: [providerInfo({ id: 'cursor' })] });

    const outcome = await resolve({});

    expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
    if (outcome.kind === 'blocked') {
      expect(outcome.message).toContain(
        'Cursor: cannot be confined to a worktree, so it never writes code for Auto',
      );
      expect(outcome.message).toContain('Settings › Models');
    }
  });

  it('runs a reading child on Cursor when only Cursor is connected', async () => {
    useAppStore.setState({ providers: [providerInfo({ id: 'cursor' })] });

    const outcome = await resolveFor({ role: 'scout', difficulty: 'standard' });

    expect(outcome).toMatchObject({ kind: 'ready', provider: 'cursor' });
  });

  it('blocks when the conversation is not open', async () => {
    const outcome = await resolveWith({ request: { ...request({}), sessionId: aSession().id } });

    expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
  });
});

type RefusalParams = {
  readonly accountId: string;
  readonly modelKey: string;
};

const refusal = ({ accountId, modelKey }: RefusalParams) => ({
  providerId: 'codex' as const,
  accountId,
  modelKey,
  plan: null,
  source: 'refused' as const,
  checkedAt: 0,
});

describe('a helper on a model the account cannot use', () => {
  const ACCOUNT = 'dev@northwind.test';

  const codexPick = async () => {
    const offered = ready({ outcome: await resolve({ difficulty: 'standard' }) });
    const codex = offered.candidates?.find((row) => row.provider === 'codex' && row.cause === null);
    if (codex === undefined) {
      throw new Error('expected a Codex candidate for the implementer');
    }
    return {
      difficulty: 'standard',
      provider: codex.provider,
      model: codex.model,
      effort: codex.effort ?? undefined,
    };
  };

  beforeEach(() => {
    useAppStore.setState({
      providers: [
        providerInfo({ id: 'anthropic' }),
        { ...providerInfo({ id: 'codex' }), identity: ACCOUNT },
        providerInfo({ id: 'cursor' }),
      ],
    });
  });

  it('moves the Lead pick off a model this account was refused', async () => {
    const pick = await codexPick();
    useAppStore.setState({
      unavailableModels: [refusal({ accountId: ACCOUNT, modelKey: pick.model })],
    });

    const outcome = ready({ outcome: await resolve(pick) });

    expect(outcome.model).not.toBe(pick.model);
    expect(outcome.source).toBe('fallback');
    expect(
      outcome.candidates?.some((row) => row.provider === 'codex' && row.model === pick.model),
    ).toBe(false);
  });

  it('stays on the same provider and says the model is not on the account', async () => {
    const pick = await codexPick();
    useAppStore.setState({
      unavailableModels: [refusal({ accountId: ACCOUNT, modelKey: pick.model })],
    });

    const outcome = ready({ outcome: await resolve(pick) });

    expect(outcome).toMatchObject({ provider: 'codex', cause: 'no-access' });
    expect(outcome.reason).toMatch(/^.+ is not on your Codex account, so this ran on .+\.$/);
    expect(outcome.reason).not.toMatch(/better|stronger|upgrade/i);
  });

  it('says it once per tree for the same model', async () => {
    const pick = await codexPick();
    useAppStore.setState({
      unavailableModels: [refusal({ accountId: ACCOUNT, modelKey: pick.model })],
    });

    const outcome = ready({
      outcome: await resolveWith({
        request: {
          ...request(pick),
          notedNoAccess: [{ provider: 'codex', model: pick.model }],
        },
      }),
    });

    expect(outcome).toMatchObject({ provider: 'codex', cause: 'no-access' });
    expect(outcome.reason).not.toContain('not on your');
  });

  it('notes a refused model hidden in Settings as hidden, not as missing from the account', async () => {
    const pick = await codexPick();
    useAppStore.setState({
      settings: { [SETTING_HIDDEN_MODELS]: JSON.stringify({ codex: [pick.model] }) },
    });

    const outcome = ready({ outcome: await resolve(pick) });

    expect(outcome.cause).not.toBe('no-access');
    expect(outcome.reason).not.toContain('not on your');
  });

  it('keeps the model for another account on the same provider', async () => {
    const pick = await codexPick();
    useAppStore.setState({
      unavailableModels: [refusal({ accountId: 'ops@acme.test', modelKey: pick.model })],
    });

    const outcome = ready({ outcome: await resolve(pick) });

    expect(outcome).toMatchObject({ provider: 'codex', model: pick.model, source: 'lead' });
  });
});

describe('the Lead picks each helper from the candidates', () => {
  it('starts the helper on the provider and model the Lead picked, with its reason', async () => {
    const offered = ready({ outcome: await resolve({ difficulty: 'standard' }) });
    const codex = offered.candidates?.find((row) => row.provider === 'codex' && row.cause === null);
    if (codex === undefined) {
      throw new Error('expected a Codex candidate for the implementer');
    }

    const outcome = ready({
      outcome: await resolve({
        difficulty: 'standard',
        provider: codex.provider,
        model: codex.model,
        effort: codex.effort ?? undefined,
        modelReason: 'Codex: most room left',
      }),
    });

    expect(outcome).toMatchObject({
      provider: 'codex',
      model: codex.model,
      source: 'lead',
      proposal: 'kept',
      reason: 'Codex: most room left',
    });
  });

  it('moves a writer the Lead sent to Cursor and says what changed', async () => {
    const outcome = ready({
      outcome: await resolve({ provider: 'cursor', model: 'sonnet-5.5', effort: 'medium' }),
    });

    expect(outcome).toMatchObject({ provider: 'anthropic', source: 'fallback', cause: 'writer' });
    expect(outcome.reason).toContain('The Lead asked for Cursor');
    expect(outcome.reason).toContain('Cursor cannot be confined to a worktree, so it never writes');
    expect(outcome.reason).toContain('Claude');
    expect(outcome.reason).toContain('First in your order');
  });

  it('takes the first provider in your order and writes the weight, model, provider and effort', async () => {
    const outcome = ready({ outcome: await resolve({ difficulty: 'standard' }) });

    expect(outcome).toMatchObject({
      provider: 'anthropic',
      source: 'rule',
      proposal: 'kept',
      weight: 'standard',
      effortAsked: null,
    });
    expect(outcome.reason).toMatch(
      /^Standard · .+ · Claude · effort .+\. First in your order, \d+% used\. Effort not asked, default of standard\.$/,
    );
  });

  it('reads the weight the Lead writes and picks a model of that weight', async () => {
    const heavy = ready({ outcome: await resolve({ difficulty: 'heavy' }) });
    const light = ready({ outcome: await resolve({ difficulty: 'light' }) });

    expect(heavy).toMatchObject({ weight: 'heavy' });
    expect(light).toMatchObject({ weight: 'light' });
    expect(heavy.model).not.toBe(light.model);
    expect(heavy.reason.startsWith('Heavy · ')).toBe(true);
    expect(light.reason.startsWith('Light · ')).toBe(true);
  });

  it('asks standard when the Lead writes no weight', async () => {
    const outcome = ready({
      outcome: await resolveWith({
        request: { ...request({}), promptText: 'Work through the ledger export.' },
      }),
    });

    expect(outcome).toMatchObject({ weight: 'standard', source: 'rule' });
  });

  it('by load, takes the provider with the most room left', async () => {
    useRules({ rules: BY_LOAD });
    useAppStore.setState({ providerStrikes: { anthropic: 0 } });

    const outcome = ready({ outcome: await resolve({ difficulty: 'standard' }) });

    expect(outcome).toMatchObject({ provider: 'codex', source: 'rule' });
    expect(outcome.reason).toContain('Most room left.');
  });

  it('never lets the session composer model steer a helper', async () => {
    useAppStore.setState({
      sessions: [{ ...SESSION, modelOverride: 'gpt-6.1-sol', providerOverride: 'codex' }],
    });

    const outcome = ready({ outcome: await resolve({ difficulty: 'standard' }) });

    expect(outcome.provider).toBe('anthropic');
  });

  it('lets the weight pick the model and ignores what a role pin says', async () => {
    useAppStore.setState({
      workspaceOverrides: {
        [WORKSPACE.id]: {
          ...EMPTY_OVERRIDES,
          defaultProviderId: 'anthropic',
          workflowRules: BY_ORDER,
          roleModels: {
            implementer: { providerId: 'anthropic', model: 'sonnet-5.5', effort: 'high' },
          },
        },
      },
    });

    const outcome = ready({ outcome: await resolve({ difficulty: 'heavy' }) });

    expect(outcome).toMatchObject({ weight: 'heavy', source: 'rule' });
    expect(outcome.model).not.toBe('sonnet-5.5');
    expect(outcome.reason).not.toContain('pinned for this role');
  });

  it('never says a lighter model fits the step: the weight does not drop by itself', async () => {
    const outcome = ready({ outcome: await resolve({ difficulty: 'standard' }) });

    expect(outcome.reason).not.toContain('lighter, fits the step');
    expect(outcome.candidates?.every((row) => row.isLighter === false)).toBe(true);
  });

  describe('the effort the Lead asks for', () => {
    it('uses an effort the model offers and stays quiet about it', async () => {
      const outcome = ready({ outcome: await resolve({ difficulty: 'heavy', effort: 'max' }) });

      expect(outcome).toMatchObject({
        weight: 'heavy',
        effort: 'max',
        effortAsked: 'max',
        proposal: 'kept',
      });
      expect(outcome.reason).toContain('effort max');
      expect(outcome.reason).not.toContain('Effort not asked');
      expect(outcome.reason).not.toContain('not offered');
    });

    it('does not take an effort alone for a model the Lead named', async () => {
      const outcome = ready({ outcome: await resolve({ difficulty: 'standard', effort: 'high' }) });

      expect(outcome).toMatchObject({ source: 'rule', effort: 'high', effortAsked: 'high' });
    });

    it('goes to the level below when the model does not offer the one asked, and says so', async () => {
      const outcome = ready({
        outcome: await resolve({ difficulty: 'standard', effort: 'minimal' }),
      });

      expect(outcome).toMatchObject({
        effort: 'low',
        effortAsked: 'minimal',
        proposal: 'adjusted',
      });
      expect(outcome.reason).toMatch(/Effort minimal not offered by .+, low used\.$/);
    });

    it('does not change the model for the effort', async () => {
      const without = ready({ outcome: await resolve({ difficulty: 'heavy' }) });
      const withEffort = ready({ outcome: await resolve({ difficulty: 'heavy', effort: 'low' }) });

      expect(withEffort.model).toBe(without.model);
      expect(withEffort.provider).toBe(without.provider);
    });

    it('ignores an effort that is not a level, uses the default of the weight and says so', async () => {
      const outcome = ready({
        outcome: await resolveWith({
          request: { ...request({ difficulty: 'standard' }), ignoredEffort: 'ultra' },
        }),
      });

      expect(outcome).toMatchObject({ effortAsked: null, effortIgnored: 'ultra' });
      expect(outcome.reason).toContain('Effort ultra is not an effort level, default of standard');
    });

    it('says the default of the weight was used when no effort was asked', async () => {
      const outcome = ready({ outcome: await resolve({ difficulty: 'heavy' }) });

      expect(outcome).toMatchObject({ effort: 'high', effortAsked: null });
      expect(outcome.reason).toContain('Effort not asked, default of heavy.');
    });
  });

  describe('a weight no model can take', () => {
    const heavyKeys = ({ provider }: { readonly provider: 'anthropic' | 'codex' }) =>
      MODEL_CATALOGS[provider]
        .filter((model) => model.presentation.costTier === 'expensive')
        .map((model) => model.key);

    beforeEach(() => {
      useAppStore.setState({
        providers: [providerInfo({ id: 'anthropic' }), providerInfo({ id: 'codex' })],
        settings: {
          ...useAppStore.getState().settings,
          [SETTING_HIDDEN_MODELS]: JSON.stringify({
            anthropic: heavyKeys({ provider: 'anthropic' }),
            codex: heavyKeys({ provider: 'codex' }),
          }),
        },
      });
    });

    it('refuses, names the weight and offers the nearest weight that has room', async () => {
      const outcome = await resolve({ difficulty: 'heavy' });

      expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
      if (outcome.kind === 'blocked') {
        expect(outcome.message).toContain('No heavy model can take the implementer role.');
        expect(outcome.message).toContain('Claude: no heavy model can run');
        expect(outcome.message).toContain('ask again with weight standard');
      }
    });

    it('never moves the weight by itself', async () => {
      const outcome = await resolve({ difficulty: 'heavy' });

      expect(outcome.kind).toBe('blocked');
    });
  });

  it('starts the reviewer of a Claude change on another model family', async () => {
    const outcome = ready({
      outcome: await resolveWith({
        request: {
          ...request({ difficulty: 'standard' }),
          role: 'reviewer',
          writerFamily: 'claude',
        },
      }),
    });
    const provider = PROVIDER_IDS.find((candidate) => candidate === outcome.provider) ?? null;

    expect(provider).not.toBeNull();
    expect(provider === null ? 'claude' : modelFamily({ provider, model: outcome.model })).not.toBe(
      'claude',
    );
  });
});

describe('an agent that goes on keeps its model', () => {
  const UNTIL_MS = 60 * 60 * 1000;
  const LOCK = { provider: 'codex', model: 'gpt-6.1-sol', effort: 'medium' } as const;

  it('goes on with the provider and model it had', async () => {
    const outcome = await resolveWith({ request: { ...request({}), agentLock: LOCK } });

    expect(outcome).toMatchObject({ kind: 'ready', ...LOCK, source: 'lock' });
  });

  it('waits while its provider cools down and says until when, never moving', async () => {
    useAppStore.setState({ providerCooldowns: { codex: UNTIL_MS } });

    const outcome = await resolveWith({ request: { ...request({}), agentLock: LOCK } });

    expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
    if (outcome.kind === 'blocked') {
      expect(outcome.message).toBe(
        `Codex is cooling down until ${formatClock({ at: UNTIL_MS })}. This agent keeps its model, so send it again then.`,
      );
    }
  });
});

describe('an Auto child when Claude and Codex are at their usage limit', () => {
  const UNTIL_MS = 60 * 60 * 1000;

  beforeEach(() => {
    useAppStore.setState({
      providerCooldowns: { anthropic: UNTIL_MS, codex: UNTIL_MS },
      settings: { ...useAppStore.getState().settings, [SETTING_HIDDEN_MODELS]: OWNER_HIDDEN },
    });
  });

  it('hands every reading role to a visible Cursor model at each difficulty', async () => {
    for (const role of ['scout', 'planner', 'investigator', 'reviewer'] as const) {
      for (const difficulty of DIFFICULTIES) {
        const outcome = ready({ outcome: await resolveFor({ role, difficulty }) });

        expect(outcome.provider).toBe('cursor');
        expect(CURSOR_HIDDEN).not.toContain(outcome.model);
      }
    }
  });

  it('refuses a writing child and names each provider with its reason', async () => {
    for (const difficulty of DIFFICULTIES) {
      const outcome = await resolveFor({ role: 'implementer', difficulty });

      expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
      if (outcome.kind === 'blocked') {
        const until = formatClock({ at: UNTIL_MS });
        expect(outcome.message).toContain(`Claude: usage limit until ${until}.`);
        expect(outcome.message).toContain(`Codex: usage limit until ${until}.`);
        expect(outcome.message).toContain(
          'Cursor: cannot be confined to a worktree, so it never writes code for Auto',
        );
        expect(outcome.message).toContain('Settings › Models');
        expect(outcome.message).not.toContain('routing default');
      }
    }
  });

  it('says Cursor has no visible model when every Cursor model is hidden', async () => {
    useAppStore.setState({
      settings: {
        ...useAppStore.getState().settings,
        [SETTING_HIDDEN_MODELS]: JSON.stringify({
          cursor: MODEL_CATALOGS.cursor.map((model) => model.key),
        }),
      },
    });

    const outcome = await resolveFor({ role: 'planner', difficulty: 'heavy' });

    expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
    if (outcome.kind === 'blocked') {
      expect(outcome.message).toContain('Cursor: every model is hidden in Settings.');
    }
  });

  it('goes back to Claude once its usage limit is over', async () => {
    const outcome = await resolveWith({
      request: { ...request({ difficulty: 'standard' }), role: 'planner' },
      nowMs: UNTIL_MS + 1,
    });

    expect(outcome).toMatchObject({ kind: 'ready', provider: 'anthropic' });
  });
});

describe('an Auto child when a provider limit reading says the week is used', () => {
  const NOW_MS = Date.parse('2026-12-09T10:00:00.000Z');
  const RESET_MS = NOW_MS + 2 * 86_400_000;

  const WEEK_REACHED: ProviderLimits = {
    providerId: 'anthropic',
    plan: 'max',
    status: 'reached',
    windows: [
      {
        kind: 'weekly',
        model: null,
        status: 'reached',
        usedFraction: 1,
        resetsAt: brandId<IsoDateTime>({ value: new Date(RESET_MS).toISOString() }),
      },
    ],
    observedAt: brandId<IsoDateTime>({ value: new Date(NOW_MS).toISOString() }),
  };

  beforeEach(() => {
    useAppStore.setState({
      providers: [providerInfo({ id: 'anthropic' }), providerInfo({ id: 'copilot' })],
      providerLimits: { anthropic: WEEK_REACHED },
      sessions: [
        {
          ...SESSION,
          providerPreference: {
            ...SESSION.providerPreference,
            enabledProviders: ['anthropic', 'copilot'],
          },
        },
      ],
    });
  });

  it('says the weekly limit and when it ends, never a missing model', async () => {
    useAppStore.setState({ providers: [providerInfo({ id: 'anthropic' })] });

    const outcome = await resolveWith({ request: request({}), nowMs: NOW_MS + 1000 });

    expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
    if (outcome.kind === 'blocked') {
      expect(outcome.message).toContain('Claude: weekly limit until');
      expect(outcome.message).not.toContain('no visible model');
    }
  });

  it('treats the reading as stale once a run on that provider ended cleanly after it', async () => {
    const outcome = await resolveChildRouting({
      state: useAppStore.getState(),
      request: request({}),
      nowMs: NOW_MS + 60_000,
      turns: [
        {
          provider: 'anthropic',
          agentId: brandId<AgentId>({ value: 'lead' }),
          cleanTurns: 3,
          lastEndedAtMs: NOW_MS + 30_000,
        },
      ],
    });

    expect(outcome).toMatchObject({ kind: 'ready', provider: 'anthropic' });
  });

  it('keeps the reading when no run ended after it', async () => {
    const outcome = await resolveChildRouting({
      state: useAppStore.getState(),
      request: request({}),
      nowMs: NOW_MS + 60_000,
      turns: [
        {
          provider: 'anthropic',
          agentId: brandId<AgentId>({ value: 'lead' }),
          cleanTurns: 3,
          lastEndedAtMs: NOW_MS - 30_000,
        },
      ],
    });

    expect(outcome).toMatchObject({ kind: 'ready', provider: 'copilot' });
  });
});

describe('an Auto child while Claude is near its limit', () => {
  const NOW_MS = Date.parse('2026-11-24T10:00:00.000Z');

  const TIGHT_CLAUDE: ProviderLimits = {
    providerId: 'anthropic',
    plan: 'max',
    status: 'ok',
    windows: [
      {
        kind: 'fiveHour',
        model: null,
        status: 'ok',
        usedFraction: 0.85,
        resetsAt: brandId<IsoDateTime>({ value: new Date(NOW_MS + 3_600_000).toISOString() }),
      },
    ],
    observedAt: brandId<IsoDateTime>({ value: new Date(NOW_MS).toISOString() }),
  };

  type RulesParams = {
    readonly isSpreadOn: boolean;
  };

  const setSpread = ({ isSpreadOn }: RulesParams) =>
    useAppStore.setState({
      workspaceOverrides: {
        [WORKSPACE.id]: {
          ...EMPTY_OVERRIDES,
          defaultProviderId: 'anthropic',
          workflowRules: { ...DEFAULT_WORKFLOW_RULES, spreadByHeadroom: isSpreadOn },
        },
      },
    });

  const resolveNow = () =>
    resolveChildRouting({
      state: useAppStore.getState(),
      request: request({ difficulty: 'standard' }),
      nowMs: NOW_MS,
      turns: [],
    });

  beforeEach(() => {
    useAppStore.setState({ providerLimits: { anthropic: TIGHT_CLAUDE } });
  });

  it('starts a writing helper on Codex while Skip a provider near its limit is on', async () => {
    setSpread({ isSpreadOn: true });

    expect(await resolveNow()).toMatchObject({ kind: 'ready', provider: 'codex' });
  });

  it('skips the session model on a Claude near its limit', async () => {
    setSpread({ isSpreadOn: true });
    useAppStore.setState({ sessions: [{ ...SESSION, modelOverride: 'claude-sonnet-5-5' }] });

    expect(await resolveNow()).toMatchObject({ kind: 'ready', provider: 'codex' });
  });

  it('puts a Claude near its limit behind Codex by order too', async () => {
    setSpread({ isSpreadOn: false });

    expect(await resolveNow()).toMatchObject({ kind: 'ready', provider: 'codex' });
  });
});

describe('a model the user named for a reviewer', () => {
  const reviewer = ({ model }: { readonly model: string }): RoutingRequest => ({
    ...request({ difficulty: 'standard', model }),
    role: 'reviewer',
    writerFamily: 'claude',
    isModelNamed: true,
  });

  it('runs the reviewer on the non-default model, even for a change of the same family', async () => {
    const outcome = ready({
      outcome: await resolveWith({ request: reviewer({ model: 'Fable 5.2' }) }),
    });

    expect(outcome).toMatchObject({ provider: 'anthropic', model: 'fable-5.2', proposal: 'kept' });
  });

  it('refuses instead of swapping in another model when the named one is unknown', async () => {
    const outcome = await resolveWith({ request: reviewer({ model: 'Fable 9.9' }) });

    expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
    expect(outcome.kind === 'blocked' ? outcome.message : '').toContain('Fable 9.9');
    expect(outcome.kind === 'blocked' ? outcome.message : '').toContain(
      'Never pick another model yourself',
    );
  });

  it('refuses when the named model is hidden in Settings', async () => {
    useAppStore.setState({
      settings: { [SETTING_HIDDEN_MODELS]: JSON.stringify({ anthropic: ['fable-5.2'] }) },
    });

    const outcome = await resolveWith({ request: reviewer({ model: 'Fable 5.2' }) });

    expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
  });

  it('refuses a retired model instead of pinning its replacement', async () => {
    const outcome = await resolveWith({ request: reviewer({ model: 'GPT-5.4' }) });

    expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
    expect(outcome.kind === 'blocked' ? outcome.message : '').toContain('GPT-5.4');
  });

  it('finds the model on a connected provider other than the default', async () => {
    const other = ready({
      outcome: await resolveWith({
        request: { ...request({ difficulty: 'standard' }), role: 'reviewer' },
      }),
    });
    const codex = other.candidates?.find((row) => row.provider === 'codex' && row.cause === null);
    if (codex === undefined) {
      throw new Error('expected a Codex candidate for the reviewer');
    }

    const outcome = ready({
      outcome: await resolveWith({ request: reviewer({ model: codex.model }) }),
    });

    expect(outcome).toMatchObject({ provider: 'codex', model: codex.model });
  });

  it('refuses a locked pick that is not the model the user named', async () => {
    const outcome = await resolveWith({
      request: {
        ...reviewer({ model: 'Fable 5.2' }),
        agentLock: {
          provider: 'codex',
          model: MODEL_CATALOGS.codex[0]?.key ?? '',
          effort: null,
        },
      },
    });

    expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
  });

  it('still lets the app choose when the user named no model', async () => {
    const outcome = await resolveWith({
      request: { ...reviewer({ model: 'Fable 9.9' }), isModelNamed: false },
    });

    expect(outcome).toMatchObject({ kind: 'ready', proposal: 'replaced' });
  });
});

describe('a model the user named while its provider is a backup', () => {
  const CODEX_SESSION = aSession({
    workspaceId: WORKSPACE.id,
    providerPreference: {
      defaultProvider: 'codex',
      allowTurnOverride: true,
      enabledProviders: ['anthropic', 'codex', 'cursor'],
    },
  });

  const policyOf = ({ claude }: { readonly claude: 'backup' | 'off' }) => ({
    [WORKSPACE.id]: {
      ...EMPTY_OVERRIDES,
      defaultProviderId: 'codex' as const,
      workflowRules: BY_ORDER,
      providerPool: [
        { id: 'codex' as const, state: 'on' as const },
        { id: 'anthropic' as const, state: claude },
        { id: 'cursor' as const, state: 'off' as const },
      ],
    },
  });

  beforeEach(() => {
    useAppStore.setState({
      sessions: [CODEX_SESSION],
      workspaceOverrides: policyOf({ claude: 'backup' }),
    });
  });

  const named = ({ model }: { readonly model: string }): RoutingRequest => ({
    ...request({ difficulty: 'standard', model }),
    sessionId: CODEX_SESSION.id,
    role: 'reviewer',
    isModelNamed: true,
  });

  it.each([
    ['anthropic/opus-5.5', 'opus-5.5'],
    ['opus-5.5', 'opus-5.5'],
    ['Opus 5.5', 'opus-5.5'],
    ['claude opus 5.5', 'opus-5.5'],
    ['anthropic/sonnet-5.5', 'sonnet-5.5'],
    ['sonnet-5.5', 'sonnet-5.5'],
    ['Sonnet 5.5', 'sonnet-5.5'],
    ['claude sonnet 5.5', 'sonnet-5.5'],
  ])('starts %s on Claude although Claude is a backup', async (asked, key) => {
    const outcome = ready({ outcome: await resolveWith({ request: named({ model: asked }) }) });

    expect(outcome).toMatchObject({ provider: 'anthropic', model: key, proposal: 'kept' });
  });

  it('still skips the backup provider when no model is named', async () => {
    const outcome = ready({
      outcome: await resolveWith({
        request: { ...named({ model: 'opus-5.5' }), isModelNamed: false, fields: {} },
      }),
    });

    expect(outcome.provider).toBe('codex');
  });

  it('says the provider is turned off in Settings when the named model really cannot run', async () => {
    useAppStore.setState({ workspaceOverrides: policyOf({ claude: 'off' }) });

    const outcome = await resolveWith({ request: named({ model: 'anthropic/opus-5.5' }) });
    const message = outcome.kind === 'blocked' ? outcome.message : '';

    expect(outcome).toMatchObject({ kind: 'blocked', code: 'no_provider' });
    expect(message).toContain('turned off in Settings');
    expect(message).not.toContain('backup');
  });
});
