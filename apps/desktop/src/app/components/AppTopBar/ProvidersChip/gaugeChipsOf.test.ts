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

const IDS: ReadonlyArray<ProviderId> = [
  'anthropic',
  'codex',
  'gemini',
  'cursor',
  'copilot',
  'opencode',
  'openrouter',
];

describe('gaugeChipsOf', () => {
  it('shows every connected provider, with or without a reading', () => {
    const chips = [
      chipOf({ providerId: 'anthropic', used: 0.42 }),
      chipOf({ providerId: 'codex', used: null, state: 'out' }),
      chipOf({ providerId: 'cursor', used: null, state: 'none' }),
      chipOf({ providerId: 'copilot', used: null, state: 'none' }),
    ];

    expect(gaugeChipsOf({ chips })).toEqual({ shown: chips, hiddenCount: 0 });
  });

  it('caps the rings at six and counts the rest', () => {
    const chips = IDS.map((providerId) => chipOf({ providerId, used: 0.1 }));

    const { shown, hiddenCount } = gaugeChipsOf({ chips });

    expect(shown).toEqual(chips.slice(0, 6));
    expect(hiddenCount).toBe(1);
  });

  it('keeps a provider that is out among the six, in provider order', () => {
    const chips = IDS.map((providerId) =>
      providerId === 'openrouter'
        ? chipOf({ providerId, used: null, state: 'out' })
        : chipOf({ providerId, used: 0.1 }),
    );

    const { shown } = gaugeChipsOf({ chips });

    expect(shown.map((chip) => chip.providerId)).toEqual([
      'anthropic',
      'codex',
      'gemini',
      'cursor',
      'copilot',
      'openrouter',
    ]);
  });
});
