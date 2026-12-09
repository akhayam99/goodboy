// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { effortsOfWeight } from './effortsOfWeight';
import { stepSizeOfWeight } from './stepSizeOfWeight';
import { stepWeightOf } from './stepWeightOf';
import { weightOfPin } from './weightOfPin';
import { weightOfRole } from './weightOfRole';
import { weightOfStepSize } from './weightOfStepSize';

describe('the weight of a step', () => {
  it('reads small, medium and large as light, standard and heavy, and back', () => {
    expect(weightOfStepSize({ size: 'small' })).toBe('light');
    expect(weightOfStepSize({ size: 'medium' })).toBe('standard');
    expect(weightOfStepSize({ size: 'large' })).toBe('heavy');
    expect(weightOfStepSize({ size: null })).toBeNull();
    expect(stepSizeOfWeight({ weight: 'light' })).toBe('small');
    expect(stepSizeOfWeight({ weight: 'standard' })).toBe('medium');
    expect(stepSizeOfWeight({ weight: 'heavy' })).toBe('large');
  });

  it('gives a scout a light weight and an implementer a standard one', () => {
    expect(weightOfRole({ role: 'scout' })).toBe('light');
    expect(weightOfRole({ role: 'implementer' })).toBe('standard');
  });

  it('reads a pin saved as a CLI id as the weight of its catalog model', () => {
    expect(weightOfPin({ provider: 'anthropic', model: 'claude-opus-5-5' })).toBe('heavy');
    expect(weightOfPin({ provider: 'anthropic', model: 'claude-haiku-5-5' })).toBe('light');
    expect(weightOfPin({ provider: 'anthropic', model: 'no-such-model' })).toBeNull();
  });

  it('starts from the old pin and finds the weight of its model', () => {
    expect(weightOfPin({ provider: 'anthropic', model: 'opus-5.5' })).toBe('heavy');
    expect(weightOfPin({ provider: 'anthropic', model: 'sonnet-5.5' })).toBe('standard');
    expect(weightOfPin({ provider: 'anthropic', model: 'haiku-5.5' })).toBe('light');
  });

  it('reads a pin to a model nobody lists as no weight at all', () => {
    expect(weightOfPin({ provider: 'anthropic', model: 'ghost-9' })).toBeNull();
    expect(weightOfPin({ provider: '', model: '' })).toBeNull();
  });

  it('reads an old pin as the weight the user moved that model to', () => {
    expect(
      weightOfPin({
        provider: 'anthropic',
        model: 'opus-5.5',
        overrides: { 'anthropic:opus-5.5': 'standard' },
      }),
    ).toBe('standard');
  });

  it('takes the weight of the step first, the pin second and the role last', () => {
    const pinned = { provider: 'anthropic', model: 'opus-5.5' } as const;

    expect(stepWeightOf({ role: 'scout', size: 'medium', ...pinned })).toEqual({
      weight: 'standard',
      source: 'step',
    });
    expect(stepWeightOf({ role: 'scout', size: null, ...pinned })).toEqual({
      weight: 'heavy',
      source: 'pin',
    });
    expect(stepWeightOf({ role: 'scout', size: null, provider: '', model: '' })).toEqual({
      weight: 'light',
      source: 'role',
    });
  });

  it('lists the efforts the models of a weight offer, only on connected providers', () => {
    const heavy = effortsOfWeight({ weight: 'heavy', providers: ['anthropic'] });

    expect(heavy.length).toBeGreaterThan(0);
    expect(heavy).toContain('high');
    expect(effortsOfWeight({ weight: 'heavy', providers: [] })).toEqual([]);
  });

  it('follows the weight a user moved a model to when it lists the efforts', () => {
    const moved = effortsOfWeight({
      weight: 'light',
      providers: ['anthropic'],
      overrides: { 'anthropic:opus-5.5': 'light' },
    });
    const shipped = effortsOfWeight({ weight: 'light', providers: ['anthropic'] });

    expect(moved.length).toBeGreaterThanOrEqual(shipped.length);
    expect(moved).toContain('high');
  });
});
