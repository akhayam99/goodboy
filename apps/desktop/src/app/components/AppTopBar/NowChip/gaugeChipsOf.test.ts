// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { LimitsChip } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { gaugeChipsOf } from './gaugeChipsOf';

type ChipParams = {
  readonly providerId: ProviderId;
  readonly used: number | null;
  readonly state?: LimitsChip['state'];
};

const chipOf = ({ providerId, used, state = 'normal' }: ChipParams): LimitsChip => ({
  providerId,
  state,
  plan: null,
  window: null,
  windows: [],
  usedFraction: used,
  resetsAt: null,
  observedAt: null,
  isStale: false,
});

describe('gaugeChipsOf', () => {
  it('shows every provider while two or fewer have a reading', () => {
    const chips = [
      chipOf({ providerId: 'anthropic', used: 0.42 }),
      chipOf({ providerId: 'codex', used: 0.78 }),
    ];

    expect(gaugeChipsOf({ chips })).toEqual({ shown: chips, hiddenCount: 0 });
  });

  it('keeps the two busiest in provider order and counts the rest', () => {
    const claude = chipOf({ providerId: 'anthropic', used: 0.91 });
    const codex = chipOf({ providerId: 'codex', used: 0.2 });
    const gemini = chipOf({ providerId: 'gemini', used: 0.84 });

    const { shown, hiddenCount } = gaugeChipsOf({ chips: [claude, codex, gemini] });

    expect(shown).toEqual([claude, gemini]);
    expect(hiddenCount).toBe(1);
  });

  it('ranks a provider that is out above every reading', () => {
    const claude = chipOf({ providerId: 'anthropic', used: 0.5 });
    const codex = chipOf({ providerId: 'codex', used: 0.6 });
    const gemini = chipOf({ providerId: 'gemini', used: null, state: 'out' });

    expect(gaugeChipsOf({ chips: [claude, codex, gemini] }).shown).toEqual([codex, gemini]);
  });

  it('draws nothing for a provider with no data at all', () => {
    const chips = [chipOf({ providerId: 'anthropic', used: null, state: 'none' })];

    expect(gaugeChipsOf({ chips })).toEqual({ shown: [], hiddenCount: 0 });
  });
});
