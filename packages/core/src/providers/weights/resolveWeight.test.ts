import { describe, expect, it } from 'vitest';
import { EFFORT_LEVELS } from '@goodboy/types';
import { candidateInputsOf } from '../candidates/candidateFixtures';
import type { CandidateNeed } from '../candidates/types';
import { rankedWeightModels } from './rankedWeightModels';
import { resolveWeight } from './resolveWeight';

type NeedParams = Pick<CandidateNeed, 'role'>;

const needOf = ({ role }: NeedParams): Omit<CandidateNeed, 'weight' | 'size'> => ({
  role,
  scope: 'helper',
});

const IMPLEMENTER = needOf({ role: 'implementer' });

const INVESTIGATOR = needOf({ role: 'investigator' });

const SCOUT = needOf({ role: 'scout' });

const NO_HEAVY_CLAUDE = {
  anthropic: [
    'opus-5.6',
    'opus-5.5',
    'opus-5',
    'opus-4.8',
    'opus-4.7',
    'opus-4.6',
    'fable-5.2',
    'fable-5.1',
    'fable-5',
  ],
};

describe('resolveWeight', () => {
  it('takes the model of the weight asked, on the first provider in the order', () => {
    const resolved = resolveWeight({
      inputs: candidateInputsOf({ on: ['anthropic', 'codex'] }),
      need: IMPLEMENTER,
      weight: 'heavy',
    });
    expect(resolved).toMatchObject({
      kind: 'picked',
      provider: 'anthropic',
      model: 'opus-5.6',
      weight: 'heavy',
      effort: 'high',
    });
  });

  it('moves to the next provider when the first is at its limit, keeping the weight', () => {
    const resolved = resolveWeight({
      inputs: candidateInputsOf({ on: ['anthropic', 'codex'], atLimit: ['anthropic'] }),
      need: IMPLEMENTER,
      weight: 'heavy',
    });
    expect(resolved).toMatchObject({
      kind: 'picked',
      provider: 'codex',
      model: 'gpt-6.3-astra',
      weight: 'heavy',
    });
  });

  it('picks a standard and a light model of the same provider by weight', () => {
    const inputs = candidateInputsOf({ on: ['anthropic'] });
    expect(resolveWeight({ inputs, need: IMPLEMENTER, weight: 'standard' })).toMatchObject({
      model: 'sonnet-5.6',
      effort: 'medium',
    });
    expect(resolveWeight({ inputs, need: IMPLEMENTER, weight: 'light' })).toMatchObject({
      model: 'haiku-5.5',
      effort: 'medium',
    });
  });

  it('never lets the effort change the model that was picked', () => {
    const inputs = candidateInputsOf({ on: ['anthropic', 'codex'] });
    for (const weight of ['heavy', 'standard', 'light'] as const) {
      const base = resolveWeight({ inputs, need: IMPLEMENTER, weight });
      for (const effort of EFFORT_LEVELS) {
        const asked = resolveWeight({ inputs, need: IMPLEMENTER, weight, effort });
        expect([asked.kind, asked.kind === 'picked' ? asked.provider : null], effort).toEqual([
          base.kind,
          base.kind === 'picked' ? base.provider : null,
        ]);
        expect(asked.kind === 'picked' ? asked.model : null, `${weight} ${effort}`).toBe(
          base.kind === 'picked' ? base.model : null,
        );
      }
    }
  });

  it('applies the effort the Lead asked for and reports it as asked', () => {
    const resolved = resolveWeight({
      inputs: candidateInputsOf({ on: ['anthropic'] }),
      need: IMPLEMENTER,
      weight: 'standard',
      effort: 'high',
    });
    expect(resolved).toMatchObject({
      kind: 'picked',
      model: 'sonnet-5.6',
      effort: 'high',
      effortAsked: 'high',
      isEffortClamped: false,
    });
  });

  it('lowers an effort the picked model does not offer and says so', () => {
    const resolved = resolveWeight({
      inputs: candidateInputsOf({ on: ['gemini'] }),
      need: SCOUT,
      weight: 'standard',
      effort: 'xhigh',
    });
    expect(resolved).toMatchObject({
      kind: 'picked',
      provider: 'gemini',
      model: 'gemini-4-carbon',
      effort: 'high',
      effortAsked: 'xhigh',
      isEffortClamped: true,
    });
  });

  it('returns a model that has no effort without one', () => {
    const resolved = resolveWeight({
      inputs: candidateInputsOf({
        on: ['anthropic'],
        hidden: { anthropic: ['haiku-5.5'] },
      }),
      need: IMPLEMENTER,
      weight: 'light',
      effort: 'high',
    });
    expect(resolved).toMatchObject({
      kind: 'picked',
      model: 'haiku-4.5',
      effort: null,
      effortAsked: 'high',
      isEffortClamped: true,
    });
  });

  it('refuses when no model of the weight has room, and offers the nearest weight that does', () => {
    const resolved = resolveWeight({
      inputs: candidateInputsOf({ on: ['anthropic'], hidden: NO_HEAVY_CLAUDE }),
      need: IMPLEMENTER,
      weight: 'heavy',
    });
    expect(resolved).toMatchObject({ kind: 'refused', weight: 'heavy', offer: 'standard' });
  });

  it('never moves the weight by itself, and offers nothing when every weight is out of room', () => {
    const resolved = resolveWeight({
      inputs: candidateInputsOf({ on: ['anthropic'], atLimit: ['anthropic'] }),
      need: IMPLEMENTER,
      weight: 'heavy',
    });
    expect(resolved).toMatchObject({ kind: 'refused', weight: 'heavy', offer: null });
  });

  it('offers light when only light has room', () => {
    const resolved = resolveWeight({
      inputs: candidateInputsOf({
        on: ['anthropic'],
        hidden: {
          anthropic: [
            ...NO_HEAVY_CLAUDE.anthropic,
            'sonnet-5.6',
            'sonnet-5.5',
            'sonnet-5',
            'sonnet-4.6',
          ],
        },
      }),
      need: IMPLEMENTER,
      weight: 'heavy',
    });
    expect(resolved).toMatchObject({ kind: 'refused', offer: 'light' });
  });

  it('keeps a thinker-only model for the roles that think, after the Opus', () => {
    const inputs = candidateInputsOf({ on: ['anthropic'] });
    expect(resolveWeight({ inputs, need: INVESTIGATOR, weight: 'heavy' })).toMatchObject({
      model: 'opus-5.6',
    });
    const noOpus = candidateInputsOf({
      on: ['anthropic'],
      hidden: {
        anthropic: ['opus-5.6', 'opus-5.5', 'opus-5', 'opus-4.8', 'opus-4.7', 'opus-4.6'],
      },
    });
    expect(resolveWeight({ inputs: noOpus, need: INVESTIGATOR, weight: 'heavy' })).toMatchObject({
      kind: 'picked',
      model: 'fable-5.2',
    });
    expect(resolveWeight({ inputs: noOpus, need: IMPLEMENTER, weight: 'heavy' })).toMatchObject({
      kind: 'refused',
    });
  });

  it('ignores a role pin, because the Lead asked for a weight', () => {
    const resolved = resolveWeight({
      inputs: candidateInputsOf({
        on: ['anthropic', 'codex'],
        rolePins: { implementer: { providerId: 'codex', model: 'gpt-6.1-sol', effort: 'medium' } },
      }),
      need: IMPLEMENTER,
      weight: 'heavy',
    });
    expect(resolved).toMatchObject({ kind: 'picked', provider: 'anthropic', model: 'opus-5.6' });
    expect(resolved.list.isPinned).toBe(false);
  });

  it('follows a weight the user moved on one model', () => {
    const inputs = candidateInputsOf({
      on: ['anthropic'],
      hidden: { anthropic: NO_HEAVY_CLAUDE.anthropic },
      modelWeights: { 'anthropic:sonnet-5.6': 'heavy' },
    });
    expect(resolveWeight({ inputs, need: IMPLEMENTER, weight: 'heavy' })).toMatchObject({
      kind: 'picked',
      model: 'sonnet-5.6',
    });
  });

  it('gives one row per provider with the weight on it and no lighter row', () => {
    const resolved = resolveWeight({
      inputs: candidateInputsOf({ on: ['anthropic', 'codex'] }),
      need: IMPLEMENTER,
      weight: 'standard',
    });
    expect(
      resolved.list.rows.map((row) => [row.provider, row.model, row.rung, row.isLighter]),
    ).toEqual([
      ['anthropic', 'sonnet-5.6', null, false],
      ['codex', 'gpt-6.2-sol', null, false],
    ]);
  });
});

describe('rankedWeightModels', () => {
  const context = candidateInputsOf({ on: ['anthropic'] });

  it('lists the newest heavy models, naming Opus before Fable', () => {
    const keys = rankedWeightModels({
      provider: 'anthropic',
      weight: 'heavy',
      canUseThinker: true,
      context,
    }).map((model) => model.key);
    expect(keys).toEqual(['opus-5.6', 'fable-5.2']);
  });

  it('leaves the thinker-only model out for a role that writes', () => {
    const keys = rankedWeightModels({
      provider: 'anthropic',
      weight: 'heavy',
      canUseThinker: false,
      context,
    }).map((model) => model.key);
    expect(keys).toEqual(['opus-5.6']);
  });

  it('turns an older version on from the fold, and treats it like any other model', () => {
    const keys = rankedWeightModels({
      provider: 'anthropic',
      weight: 'heavy',
      canUseThinker: false,
      context: { ...context, hidden: { anthropic: ['fable-5.2'] } },
    }).map((model) => model.key);
    expect(keys).toEqual(['opus-5.6', 'opus-5.5', 'opus-5', 'opus-4.8', 'opus-4.7', 'opus-4.6']);
  });

  it('puts each variant of a line in its own weight', () => {
    const lists = (['heavy', 'standard', 'light'] as const).map((weight) =>
      rankedWeightModels({ provider: 'codex', weight, canUseThinker: false, context }).map(
        (model) => model.key,
      ),
    );
    expect(lists).toEqual([['gpt-6.3-astra'], ['gpt-6.2-sol', 'gpt-6.1-terra'], ['gpt-6-luna']]);
  });
});
