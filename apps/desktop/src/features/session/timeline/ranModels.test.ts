import { describe, expect, it } from 'vitest';
import type { ProviderId } from '@goodboy/types';
import { modelsSummary } from './ranModels';

describe('modelsSummary', () => {
  const route = ({ name, provider }: { readonly name: string; readonly provider: ProviderId }) => ({
    key: `${provider}:${name}`,
    name,
    provider,
  });

  it('says nothing when no model ran', () => {
    expect(modelsSummary({ models: [] })).toBeNull();
  });

  it('prints one model by its name', () => {
    expect(
      modelsSummary({ models: [route({ name: 'Sonnet 5.5', provider: 'anthropic' })] })?.name,
    ).toBe('Sonnet 5.5');
  });

  it('carries the effort of a single model and drops it for a run', () => {
    const single = { ...route({ name: 'Opus 5.5', provider: 'anthropic' }), effort: 'High' };

    expect(modelsSummary({ models: [single] })?.detail).toBe('High');
    expect(modelsSummary({ models: [single], isRun: true })?.detail).toBeNull();
  });

  it('prints the model an agent ended on and names the one it started on', () => {
    const summary = modelsSummary({
      models: [
        route({ name: 'Kimi K3', provider: 'moonshot' }),
        route({ name: 'Sonnet 5.5', provider: 'anthropic' }),
      ],
    });

    expect(summary?.name).toBe('Sonnet 5.5');
    expect(summary?.detail).toBe('from Kimi K3');
    expect(summary?.providers).toEqual(['moonshot', 'anthropic']);
  });

  it('counts the models once an agent ran on three or more', () => {
    const summary = modelsSummary({
      models: [
        route({ name: 'Kimi K3', provider: 'moonshot' }),
        route({ name: 'Sonnet 5.5', provider: 'anthropic' }),
        route({ name: 'GPT-6.1', provider: 'codex' }),
      ],
    });

    expect(summary?.name).toBe('3 models');
    expect(summary?.detail).toBeNull();
    expect(summary?.providers).toEqual(['moonshot', 'anthropic', 'codex']);
  });

  it('counts a model once when it came back after a fallback', () => {
    const summary = modelsSummary({
      models: [
        route({ name: 'Sonnet 5.5', provider: 'anthropic' }),
        route({ name: 'Kimi K3', provider: 'moonshot' }),
        route({ name: 'Sonnet 5.5', provider: 'anthropic' }),
      ],
    });

    expect(summary?.name).toBe('Kimi K3');
    expect(summary?.detail).toBe('from Sonnet 5.5');
  });

  it('sums a run on two models up as the busiest model plus one', () => {
    const summary = modelsSummary({
      isRun: true,
      models: [
        { ...route({ name: 'Sonnet 5.5', provider: 'anthropic' }), stepCount: 1 },
        { ...route({ name: 'GPT-6.1', provider: 'codex' }), stepCount: 3 },
      ],
    });

    expect(summary?.name).toBe('GPT-6.1');
    expect(summary?.detail).toBe('+ 1 model');
    expect(summary?.providers).toEqual(['anthropic', 'codex']);
  });

  it('names the model with most steps on a run and counts the others, never a clipped name', () => {
    const summary = modelsSummary({
      isRun: true,
      models: [
        { ...route({ name: 'Composer 2', provider: 'cursor' }), stepCount: 1 },
        { ...route({ name: 'Sonnet 5.5', provider: 'anthropic' }), stepCount: 4 },
        { ...route({ name: 'GPT-6.1', provider: 'codex' }), stepCount: 2 },
      ],
    });

    expect(summary?.name).toBe('Sonnet 5.5');
    expect(summary?.detail).toBe('+ 2 models');
  });

  it('prints a run on one model by that name alone', () => {
    const summary = modelsSummary({
      isRun: true,
      models: [route({ name: 'Sonnet 5.5', provider: 'anthropic' })],
    });

    expect(summary?.name).toBe('Sonnet 5.5');
    expect(summary?.detail).toBeNull();
  });
});
