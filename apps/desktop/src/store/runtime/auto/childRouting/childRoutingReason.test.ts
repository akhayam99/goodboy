// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Candidate, CandidateList } from '@goodboy/core/providers';
import { childRoutingReason } from './childRoutingReason';

type CandidateParams = {
  readonly over?: Partial<Candidate>;
};

const candidateOf = ({ over = {} }: CandidateParams = {}): Candidate => ({
  provider: 'anthropic',
  model: 'opus-5.5',
  effort: 'high',
  rung: null,
  isLighter: false,
  order: 1,
  family: 'claude',
  room: { usedPercent: 85, isEstimated: false },
  load: 0,
  price: null,
  cause: null,
  weight: 'heavy',
  effortAsked: null,
  isEffortClamped: false,
  ...over,
});

type ListParams = {
  readonly rows: ReadonlyArray<Candidate>;
  readonly rule?: CandidateList['rule'];
};

const listOf = ({ rows, rule = 'order' }: ListParams): CandidateList => ({
  rule,
  rows,
  excluded: [],
  isPinned: false,
  isSameFamilyKept: false,
});

type RuleParams = {
  readonly pick: Candidate;
  readonly ignoredEffort?: string;
};

const ruleLineOf = ({ pick, ignoredEffort }: RuleParams): string =>
  childRoutingReason({
    why: {
      kind: 'rule',
      candidate: pick,
      list: listOf({ rows: [pick] }),
      ...(ignoredEffort !== undefined && { ignoredEffort }),
    },
  });

describe('the decision line of a child the Lead asked a weight for', () => {
  it('starts with the weight, the model, the provider and the effort', () => {
    expect(
      ruleLineOf({ pick: candidateOf() }).startsWith('Heavy · Opus 5.5 · Claude · effort high. '),
    ).toBe(true);
  });

  it('says first in your order with the room it has', () => {
    expect(ruleLineOf({ pick: candidateOf() })).toContain('First in your order, 85% used.');
  });

  it('says an earlier provider is near its limit when the pick is not the first', () => {
    const earlier = candidateOf({
      over: {
        provider: 'codex',
        model: 'gpt-6.2-astra',
        order: 1,
        room: { usedPercent: 95, isEstimated: false },
      },
    });
    const pick = candidateOf({ over: { order: 2 } });
    const line = childRoutingReason({
      why: { kind: 'rule', candidate: pick, list: listOf({ rows: [earlier, pick] }) },
    });

    expect(line).toContain('Codex is at 95% of its limit.');
  });

  it('says the effort was not asked and which default stands in', () => {
    expect(
      ruleLineOf({ pick: candidateOf() }).endsWith('Effort not asked, default of heavy.'),
    ).toBe(true);
  });

  it('says nothing about an effort the model offered as asked', () => {
    const line = ruleLineOf({ pick: candidateOf({ over: { effortAsked: 'high' } }) });

    expect(line).not.toContain('Effort not asked');
    expect(line).not.toContain('not offered');
  });

  it('says the effort asked, the model that did not offer it and the one used', () => {
    const line = ruleLineOf({
      pick: candidateOf({
        over: {
          provider: 'gemini',
          model: 'gemini-4-carbon',
          weight: 'standard',
          effort: 'high',
          effortAsked: 'xhigh',
          isEffortClamped: true,
        },
      }),
    });

    expect(line).toContain('Standard · ');
    expect(line).toMatch(/Effort very high not offered by .+, high used\.$/);
  });

  it('says a model with no effort setting has none', () => {
    const line = ruleLineOf({
      pick: candidateOf({
        over: {
          provider: 'cursor',
          model: 'composer-2.5',
          weight: 'standard',
          effort: null,
          effortAsked: 'high',
          isEffortClamped: true,
        },
      }),
    });

    expect(line).toMatch(/Effort high not offered by .+, it has no effort setting\.$/);
  });

  it('names an effort that is not a level and the default used in its place', () => {
    const line = ruleLineOf({ pick: candidateOf(), ignoredEffort: 'ultra' });

    expect(line).toContain('Effort ultra is not an effort level, default of heavy used.');
  });

  it('says the provider with the most room left when the rule is by load', () => {
    const pick = candidateOf();
    const line = childRoutingReason({
      why: { kind: 'rule', candidate: pick, list: listOf({ rows: [pick], rule: 'load' }) },
    });

    expect(line).toContain('Most room left.');
  });

  it('never writes the words of a pin or of a lighter model', () => {
    const line = ruleLineOf({ pick: candidateOf() });

    expect(line).not.toContain('pinned for this role');
    expect(line).not.toContain('lighter, fits the step');
  });

  it('keeps the words of the Lead when it named the model', () => {
    expect(
      childRoutingReason({
        why: { kind: 'lead', candidate: candidateOf(), leadReason: 'Opus reads it best.' },
      }),
    ).toBe('Opus reads it best.');
  });
});
