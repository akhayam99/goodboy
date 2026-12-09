import { describe, expect, it } from 'vitest';
import { type ProviderId } from '@goodboy/types';
import { WEIGHT_CLASSES } from '@goodboy/types/weights';
import { EFFORT_LADDER } from '../autoRouting/effortLadder';
import { defaultEffortForWeight } from './defaultEffortForWeight';
import { RUNG_OF_WEIGHT } from './rungOfWeight';

const CURATED = ['anthropic', 'codex', 'gemini', 'cursor'] as const;

describe('defaultEffortForWeight', () => {
  it('gives heavy high, standard medium and light medium, the steps of the ladder of today', () => {
    for (const provider of CURATED) {
      expect(defaultEffortForWeight({ weight: 'heavy', provider }), provider).toBe('high');
      expect(defaultEffortForWeight({ weight: 'standard', provider }), provider).toBe('medium');
      expect(defaultEffortForWeight({ weight: 'light', provider }), provider).toBe('medium');
    }
  });

  it('reads the effort of the first job of the step the weight stands for', () => {
    for (const provider of CURATED) {
      for (const weight of WEIGHT_CLASSES) {
        const job = EFFORT_LADDER[provider][RUNG_OF_WEIGHT[weight]].find(
          (candidate) => candidate.effort != null,
        );
        expect(defaultEffortForWeight({ weight, provider }), `${provider} ${weight}`).toBe(
          job?.effort,
        );
      }
    }
  });

  it('maps heavy to the top step, standard to standard and light to light', () => {
    expect(RUNG_OF_WEIGHT).toEqual({ heavy: 'top', standard: 'standard', light: 'light' });
  });

  it('gives a provider with no ladder the defaults of Claude', () => {
    const others: ReadonlyArray<ProviderId> = ['copilot', 'moonshot', 'opencode'];
    for (const provider of others) {
      expect(defaultEffortForWeight({ weight: 'heavy', provider }), provider).toBe('high');
      expect(defaultEffortForWeight({ weight: 'light', provider }), provider).toBe('medium');
    }
  });
});
