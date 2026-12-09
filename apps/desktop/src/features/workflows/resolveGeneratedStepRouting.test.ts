// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { resolveGeneratedStepRouting } from './resolveGeneratedStepRouting';

describe('resolveGeneratedStepRouting', () => {
  it('turns the difficulty a step states into a weight and keeps the effort it asks', () => {
    const routing = resolveGeneratedStepRouting({
      routing: {
        provider: 'anthropic',
        model: 'opus-5.5',
        effort: 'high',
        taskType: 'planning',
        difficulty: 'heavy',
        modelReason: 'The plan has to reconcile three subsystems.',
      },
      promptPrefix: 'Plan the migration.',
      emittingProvider: 'anthropic',
    });

    expect(routing.pick).toEqual({ size: 'large', effort: 'high' });
    expect(routing.taskProfile).toEqual({
      taskType: 'planning',
      difficulty: 'heavy',
      basis: 'agent',
    });
  });

  it('never stores the provider or the model a step names', () => {
    const routing = resolveGeneratedStepRouting({
      routing: { provider: 'codex', model: 'gpt-6.1-sol', effort: 'high', difficulty: 'light' },
      promptPrefix: 'Review it.',
      emittingProvider: 'anthropic',
    });

    expect(routing.pick).toEqual({ size: 'small', effort: 'high' });
    expect(Object.keys(routing.pick ?? {}).sort()).toEqual(['effort', 'size']);
  });

  it('leaves a step that states nothing to its role', () => {
    const routing = resolveGeneratedStepRouting({
      routing: undefined,
      promptPrefix: '',
      emittingProvider: 'anthropic',
    });

    expect(routing.pick).toBeNull();
  });

  it('writes a weight for a step that stated a difficulty and no model', () => {
    const routing = resolveGeneratedStepRouting({
      routing: { taskType: 'implementation', difficulty: 'standard' },
      promptPrefix: 'Build it.',
      emittingProvider: 'anthropic',
    });

    expect(routing.pick).toEqual({ size: 'medium', effort: null });
    expect(routing.taskProfile).toEqual({
      taskType: 'implementation',
      difficulty: 'standard',
      basis: 'agent',
    });
  });

  it('stores no profile when the agent states none and the text says nothing', () => {
    const routing = resolveGeneratedStepRouting({
      routing: { provider: 'anthropic', model: 'opus-5.5' },
      promptPrefix: '',
      emittingProvider: 'anthropic',
    });

    expect(routing.pick).toBeNull();
    expect(routing.taskProfile).toBeNull();
  });

  it('keeps the effort of a heavy step whose model is missing or unknown', () => {
    const missing = resolveGeneratedStepRouting({
      routing: { effort: 'high', difficulty: 'heavy' },
      promptPrefix: 'Plan it.',
      emittingProvider: 'anthropic',
    });
    const unknown = resolveGeneratedStepRouting({
      routing: { provider: 'anthropic', model: 'not-a-model', effort: 'high', difficulty: 'heavy' },
      promptPrefix: 'Plan it.',
      emittingProvider: 'anthropic',
    });
    const refused = resolveGeneratedStepRouting({
      routing: { effort: 'turbo', difficulty: 'heavy' },
      promptPrefix: 'Plan it.',
      emittingProvider: 'anthropic',
    });

    expect(missing.pick).toEqual({ size: 'large', effort: 'high' });
    expect(unknown.pick).toEqual({ size: 'large', effort: 'high' });
    expect(refused.pick).toEqual({ size: 'large', effort: null });
  });
});
