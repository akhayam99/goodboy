import { describe, expect, it } from 'vitest';
import { resolveWeightEffort } from './resolveWeightEffort';

describe('resolveWeightEffort', () => {
  it('uses the default of the weight when the Lead asks for no effort, and says so', () => {
    expect(
      resolveWeightEffort({ provider: 'anthropic', model: 'opus-5.5', weight: 'heavy' }),
    ).toEqual({ effort: 'high', asked: null, isDefault: true, isClamped: false });
    expect(
      resolveWeightEffort({ provider: 'anthropic', model: 'sonnet-5.5', weight: 'standard' }),
    ).toMatchObject({ effort: 'medium', isDefault: true });
    expect(
      resolveWeightEffort({ provider: 'anthropic', model: 'haiku-5.5', weight: 'light' }),
    ).toMatchObject({ effort: 'medium', isDefault: true });
  });

  it('keeps the effort the Lead asked for when the model offers it', () => {
    expect(
      resolveWeightEffort({
        provider: 'anthropic',
        model: 'opus-5.5',
        weight: 'heavy',
        asked: 'max',
      }),
    ).toEqual({ effort: 'max', asked: 'max', isDefault: false, isClamped: false });
  });

  it('lowers an effort the model does not offer to the nearest level below', () => {
    const resolved = resolveWeightEffort({
      provider: 'anthropic',
      model: 'opus-4.6',
      weight: 'heavy',
      asked: 'xhigh',
    });
    expect(resolved).toEqual({ effort: 'high', asked: 'xhigh', isDefault: false, isClamped: true });
  });

  it('lowers an effort above the range of a model to its highest level', () => {
    expect(
      resolveWeightEffort({
        provider: 'gemini',
        model: 'gemini-4-carbon',
        weight: 'standard',
        asked: 'max',
      }),
    ).toMatchObject({ effort: 'high', isClamped: true });
  });

  it('raises an effort only when nothing below is offered', () => {
    const raised = resolveWeightEffort({
      provider: 'cursor',
      model: 'grok-4.7',
      weight: 'standard',
      asked: 'low',
    });
    expect(raised).toMatchObject({ effort: 'medium', isClamped: true });
    const lowered = resolveWeightEffort({
      provider: 'cursor',
      model: 'grok-4.7',
      weight: 'standard',
      asked: 'max',
    });
    expect(lowered).toMatchObject({ effort: 'medium', isClamped: true });
  });

  it('returns no effort for a model that has none, and says the asked effort was dropped', () => {
    expect(
      resolveWeightEffort({ provider: 'anthropic', model: 'sonnet-4.5', weight: 'standard' }),
    ).toEqual({ effort: null, asked: null, isDefault: true, isClamped: false });
    expect(
      resolveWeightEffort({
        provider: 'anthropic',
        model: 'sonnet-4.5',
        weight: 'standard',
        asked: 'high',
      }),
    ).toEqual({ effort: null, asked: 'high', isDefault: false, isClamped: true });
  });

  it('clamps the default of the weight too, without calling it a request', () => {
    const resolved = resolveWeightEffort({
      provider: 'cursor',
      model: 'grok-4.7',
      weight: 'heavy',
    });
    expect(resolved).toMatchObject({ effort: 'medium', asked: null, isClamped: false });
  });
});
