// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  getCheapModel,
  MODEL_CATALOGS,
  modelEffortLevels,
  weightClassOf,
} from '@goodboy/core/providers';
import type { ProviderId, Step, StepId, WorkflowId } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import { resolveStepRouting } from './resolveStepRouting';

const WF_ID = 'wf-1' as WorkflowId;

type KeyParams = {
  readonly provider: ProviderId;
  readonly key: string;
};

const weightClassOfKey = ({ provider, key }: KeyParams): WeightClass | null => {
  const model = MODEL_CATALOGS[provider].find((candidate) => candidate.key === key);
  return model === undefined ? null : weightClassOf({ model });
};

const step = (patch: Partial<Step>): Step =>
  ({
    id: 's-1' as StepId,
    workflowId: WF_ID,
    ordinal: 0,
    name: 'Do the thing',
    promptPrefix: '',
    ...patch,
  }) as Step;

const decidedStep = (): Step =>
  step({
    role: 'implementer',
    providerOverride: 'codex',
    modelOverride: 'gpt-5.6-sol',
    effort: 'high',
    routingDecision: {
      version: 1,
      proposal: null,
      selected: { provider: 'codex', model: 'gpt-5.6-sol', effort: 'high' },
      source: 'agent',
      reason: 'The refactor needs deep reasoning.',
      adjustment: 'none',
      executed: null,
    },
  });

describe('resolveStepRouting', () => {
  it('keeps the decided selection above every configured preference', () => {
    const routing = resolveStepRouting({
      step: decidedStep(),
      kind: 'implementer',
      roleModels: {
        implementer: { providerId: 'anthropic', model: 'sonnet-5', effort: 'medium' },
      },
      sessionProvider: 'anthropic',
      sessionEffort: 'low',
    });

    expect(routing).toEqual({ provider: 'codex', model: 'gpt-5.6-sol', effort: 'high' });
  });

  it('keeps a deliberate null effort instead of refilling it from a fallback', () => {
    const noEffortControl = step({
      role: 'implementer',
      providerOverride: 'anthropic',
      modelOverride: 'sonnet-5',
      effort: 'high',
      routingDecision: {
        version: 1,
        proposal: null,
        selected: { provider: 'anthropic', model: 'sonnet-5', effort: null },
        source: 'agent',
        reason: 'This model has no effort control.',
        adjustment: 'none',
        executed: null,
      },
    });

    const routing = resolveStepRouting({
      step: noEffortControl,
      kind: 'implementer',
      roleModels: { implementer: { providerId: 'codex', model: 'gpt-5.6-sol', effort: 'xhigh' } },
      sessionEffort: 'low',
    });

    expect(routing.effort).toBe(null);
  });

  it('lets an explicit lock win over the decision beside it', () => {
    const locked = {
      ...decidedStep(),
      routingLock: {
        version: 1,
        pick: { provider: 'anthropic', model: 'opus-5', effort: 'xhigh' },
        origin: 'user',
      },
    } as Step;

    const routing = resolveStepRouting({ step: locked, kind: 'implementer', roleModels: null });

    expect(routing).toEqual({ provider: 'anthropic', model: 'opus-5', effort: 'xhigh' });
  });

  it('routes a roleless agent on the session model above the kind default', () => {
    const withSession = resolveStepRouting({
      step: null,
      kind: 'generic',
      roleModels: null,
      sessionProvider: 'anthropic',
      sessionModel: 'opus-5',
    });
    const withoutSession = resolveStepRouting({
      step: null,
      kind: 'generic',
      roleModels: null,
      sessionProvider: 'anthropic',
    });

    expect(withSession.model).toBe('opus-5');
    expect(withoutSession.model).not.toBe('opus-5');
  });

  it('does not read a model pinned on the step, the agent pin stays', () => {
    const routing = resolveStepRouting({
      step: step({ modelOverride: 'opus-5' }),
      kind: 'generic',
      roleModels: null,
      agentModel: 'haiku-4.5',
    });

    expect(routing.model).toBe('haiku-4.5');
  });

  it('prefers the role recommendation over the name-inferred kind default', () => {
    const byRole = resolveStepRouting({
      step: step({ role: 'planner' }),
      kind: 'generic',
      roleModels: null,
    });
    const byKind = resolveStepRouting({ step: null, kind: 'generic', roleModels: null });

    expect(byRole.effort).toBe('high');
    expect(byKind.effort).not.toBe('high');
  });

  it('falls back to the agent pin when the step carries no routing', () => {
    const routing = resolveStepRouting({
      step: step({}),
      kind: 'generic',
      roleModels: null,
      agentModel: 'sonnet-5',
    });

    expect(routing.model).toBe('sonnet-5');
  });

  it('takes the effort from the step when the orchestrator set one', () => {
    const routing = resolveStepRouting({
      step: step({ role: 'implementer', effort: 'xhigh' }),
      kind: 'generic',
      roleModels: null,
    });

    expect(routing.effort).toBe('xhigh');
  });

  it('reports the provider the agent actually runs on, not one guessed from the model', () => {
    const routing = resolveStepRouting({
      step: step({}),
      kind: 'generic',
      roleModels: null,
      agentModel: 'gpt-5.6-sol',
      agentProvider: 'cursor',
    });

    expect(routing.provider).toBe('cursor');
    expect(routing.model).toBe('gpt-5.6-sol');
  });

  it('does not read a provider pinned on the step, the agent provider stays', () => {
    const routing = resolveStepRouting({
      step: step({ providerOverride: 'codex' }),
      kind: 'generic',
      roleModels: null,
      agentProvider: 'cursor',
    });

    expect(routing.provider).toBe('cursor');
  });

  it('keeps the Provider studio role preference above the session default', () => {
    const routing = resolveStepRouting({
      step: step({ role: 'scout' }),
      kind: 'scout',
      roleModels: { scout: { providerId: 'codex', model: 'gpt-5.6-sol', effort: 'medium' } },
      sessionProvider: 'cursor',
    });

    expect(routing.provider).toBe('codex');
    expect(routing.model).toBe('gpt-5.6-sol');
    expect(routing.effort).toBe('medium');
  });

  it('routes the session default above the hardcoded fallback when no preference exists', () => {
    const routing = resolveStepRouting({
      step: null,
      kind: 'scout',
      roleModels: null,
      sessionProvider: 'codex',
    });

    expect(routing.provider).toBe('codex');
    expect(routing.model).toBe(getCheapModel('codex'));
    expect(routing.effort).toBe('medium');
  });

  it('lets the session default stand over a provider pinned on the step', () => {
    const routing = resolveStepRouting({
      step: step({ providerOverride: 'anthropic' }),
      kind: 'generic',
      roleModels: null,
      sessionProvider: 'codex',
    });

    expect(routing.provider).toBe('codex');
  });

  it('keeps a real agent override above the role preference', () => {
    const routing = resolveStepRouting({
      step: step({ role: 'scout' }),
      kind: 'scout',
      roleModels: { scout: { providerId: 'codex', model: 'gpt-5.6-sol', effort: 'medium' } },
      agentProvider: 'cursor',
    });

    expect(routing.provider).toBe('cursor');
  });

  it('applies the session effort only below every explicit effort', () => {
    const plain = resolveStepRouting({
      step: step({}),
      kind: 'generic',
      roleModels: null,
      sessionProvider: 'anthropic',
      sessionEffort: 'high',
    });
    const preferred = resolveStepRouting({
      step: step({ role: 'scout' }),
      kind: 'scout',
      roleModels: { scout: { providerId: 'codex', model: 'gpt-5.6-sol', effort: 'medium' } },
      sessionEffort: 'high',
    });

    expect(plain.effort).toBe('high');
    expect(preferred.effort).toBe('medium');
  });

  it('runs a planner step on its role set, by the size of the step', () => {
    const roleModels = {
      planner: {
        providerId: 'anthropic',
        model: 'claude-opus-5-5',
        effort: 'high',
        models: [
          { providerId: 'anthropic', model: 'claude-opus-5-5' },
          { providerId: 'anthropic', model: 'claude-haiku-4-5' },
        ],
      },
    } as const;
    const large = resolveStepRouting({
      step: step({ role: 'planner', size: 'large' }),
      kind: 'planner',
      roleModels,
    });
    const small = resolveStepRouting({
      step: step({ role: 'planner', size: 'small' }),
      kind: 'planner',
      roleModels,
    });

    expect(large.model).toBe('opus-5.5');
    expect(small.model).toBe('haiku-4.5');
  });

  it('leaves a role without a set on Auto, whatever the step size', () => {
    const roleModels = {
      planner: {
        providerId: 'anthropic',
        model: 'claude-opus-5-5',
        effort: 'high',
        models: [{ providerId: 'anthropic', model: 'claude-haiku-4-5' }],
      },
    } as const;
    const withoutSet = resolveStepRouting({
      step: step({ role: 'implementer', size: 'small' }),
      kind: 'implementer',
      roleModels,
    });
    const auto = resolveStepRouting({
      step: step({ role: 'implementer', size: 'small' }),
      kind: 'implementer',
      roleModels: null,
    });

    expect(withoutSet).toEqual(auto);
  });
});

describe('resolveStepRouting with two providers', () => {
  const scope = {
    defaultProvider: 'anthropic' as const,
    connected: ['anthropic', 'codex'] as const,
    policy: [
      { id: 'anthropic' as const, state: 'on' as const },
      { id: 'codex' as const, state: 'on' as const },
    ],
  };
  const implementer = step({ role: 'implementer' });

  it('plans a step on the candidate stored when the run started', () => {
    const routing = resolveStepRouting({
      step: {
        ...implementer,
        routingDecision: {
          version: 1,
          proposal: null,
          selected: { provider: 'codex', model: 'gpt-6.1-sol', effort: 'medium' },
          source: 'kind_default',
          reason: 'Codex: most room left',
          adjustment: 'none',
          executed: null,
        },
      },
      kind: 'implementer',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope: { ...scope, headroom: { anthropic: 'tight', codex: 'ok' } },
    });

    expect(routing).toEqual({ provider: 'codex', model: 'gpt-6.1-sol', effort: 'medium' });
  });

  it('keeps the session provider first with the switch off', () => {
    const routing = resolveStepRouting({
      step: implementer,
      kind: 'implementer',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope,
    });

    expect(routing.provider).toBe('anthropic');
  });

  it('plans a model of the weight the step asks for', () => {
    const heavy = resolveStepRouting({
      step: step({ role: 'implementer', size: 'large' }),
      kind: 'implementer',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope,
    });
    const light = resolveStepRouting({
      step: step({ role: 'implementer', size: 'small' }),
      kind: 'implementer',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope,
    });

    expect(weightClassOfKey({ provider: heavy.provider, key: heavy.model })).toBe('heavy');
    expect(weightClassOfKey({ provider: light.provider, key: light.model })).toBe('light');
  });

  it('reads an old pinned model as the weight of that model', () => {
    const routing = resolveStepRouting({
      step: step({
        role: 'implementer',
        providerOverride: 'anthropic',
        modelOverride: 'opus-5.5',
      }),
      kind: 'implementer',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope: { ...scope, hidden: { anthropic: ['opus-5.5'] } },
    });

    expect(weightClassOfKey({ provider: routing.provider, key: routing.model })).toBe('heavy');
    expect(routing.model).not.toBe('opus-5.5');
  });

  it('plans the effort an old pin asked, lowered to the model it picks', () => {
    const routing = resolveStepRouting({
      step: step({ role: 'implementer', size: 'small', effort: 'max' }),
      kind: 'implementer',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope,
    });

    const levels = modelEffortLevels({ model: routing.model, provider: routing.provider });
    expect(routing.effort).not.toBeNull();
    expect(levels).toContain(routing.effort);
  });

  it('never plans a provider that is Off for a step that asks a weight', () => {
    const routing = resolveStepRouting({
      step: step({ role: 'implementer', size: 'large', providerOverride: 'codex' }),
      kind: 'implementer',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope: {
        ...scope,
        policy: [
          { id: 'anthropic' as const, state: 'on' as const },
          { id: 'codex' as const, state: 'off' as const },
        ],
      },
    });

    expect(routing.provider).toBe('anthropic');
  });
});

describe('resolveStepRouting with hidden models', () => {
  const scope = {
    defaultProvider: 'anthropic' as const,
    hidden: { anthropic: ['sonnet-5.5', 'sonnet-5'] },
  };

  it('never plans a hidden model for a role step', () => {
    const routing = resolveStepRouting({
      step: step({ role: 'implementer' }),
      kind: 'implementer',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope,
    });

    expect(routing.provider).toBe('anthropic');
    expect(['sonnet-5.5', 'sonnet-5']).not.toContain(routing.model);
  });

  it('never plans a hidden model for a step that names one, it plans the weight of that model', () => {
    const routing = resolveStepRouting({
      step: step({ role: 'implementer', providerOverride: 'anthropic', modelOverride: 'sonnet-5' }),
      kind: 'implementer',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope,
    });

    expect(['sonnet-5.5', 'sonnet-5']).not.toContain(routing.model);
    expect(weightClassOfKey({ provider: routing.provider, key: routing.model })).toBe('standard');
  });

  it('keeps a hidden model the agent was picked on by hand', () => {
    const routing = resolveStepRouting({
      step: step({ role: 'implementer' }),
      kind: 'implementer',
      roleModels: null,
      agentProvider: 'anthropic',
      agentModel: 'sonnet-5',
      sessionProvider: 'anthropic',
      scope,
    });

    expect(routing.model).toBe('sonnet-5');
  });
});

describe('resolveStepRouting with an old CLI', () => {
  it('never plans a model the installed CLI cannot run', () => {
    const routing = resolveStepRouting({
      step: step({ role: 'implementer', size: 'large' }),
      kind: 'implementer',
      roleModels: null,
      sessionProvider: 'codex',
      scope: {
        defaultProvider: 'codex',
        connected: ['codex'],
        cliVersions: { codex: '0.170.0' },
      },
    });

    expect(routing.provider).toBe('codex');
    expect(routing.model).not.toBe('gpt-6.2-sol');
  });
});

describe('resolveStepRouting reads a step pin as the weight of its model', () => {
  const pinned = (model: string) =>
    step({ role: 'scout', providerOverride: 'codex', modelOverride: model });
  const scope = {
    defaultProvider: 'anthropic' as const,
    connected: ['anthropic', 'codex'] as const,
    policy: [
      { id: 'anthropic' as const, state: 'on' as const },
      { id: 'codex' as const, state: 'on' as const },
    ],
  };

  it('plans the default model of that weight without a scope', () => {
    const heavy = resolveStepRouting({
      step: pinned('gpt-6.2-astra'),
      kind: 'scout',
      roleModels: null,
      sessionProvider: 'anthropic',
    });
    const role = resolveStepRouting({
      step: step({ role: 'scout' }),
      kind: 'scout',
      roleModels: null,
      sessionProvider: 'anthropic',
    });

    expect(weightClassOfKey({ provider: heavy.provider, key: heavy.model })).toBe('heavy');
    expect(weightClassOfKey({ provider: role.provider, key: role.model })).toBe('light');
  });

  it('falls back to the role default when the pinned model has no weight', () => {
    const retired = resolveStepRouting({
      step: pinned('model-that-is-gone'),
      kind: 'scout',
      roleModels: null,
      sessionProvider: 'anthropic',
    });
    const role = resolveStepRouting({
      step: step({ role: 'scout' }),
      kind: 'scout',
      roleModels: null,
      sessionProvider: 'anthropic',
    });

    expect(retired).toEqual(role);
  });

  it('picks a model of that weight by availability in a scope', () => {
    const routing = resolveStepRouting({
      step: pinned('gpt-6.2-astra'),
      kind: 'scout',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope,
    });

    expect(weightClassOfKey({ provider: routing.provider, key: routing.model })).toBe('heavy');
  });

  it('never picks a provider that is Off, and lets the step size win over the pin', () => {
    const off = resolveStepRouting({
      step: pinned('gpt-6.2-astra'),
      kind: 'scout',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope: {
        ...scope,
        policy: [
          { id: 'anthropic', state: 'on' },
          { id: 'codex', state: 'off' },
        ],
      },
    });
    const sized = resolveStepRouting({
      step: { ...pinned('gpt-6.2-astra'), size: 'small' },
      kind: 'scout',
      roleModels: null,
      sessionProvider: 'anthropic',
      scope,
    });

    expect(off.provider).toBe('anthropic');
    expect(weightClassOfKey({ provider: sized.provider, key: sized.model })).toBe('light');
  });
});
