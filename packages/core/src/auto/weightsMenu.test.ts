import { describe, expect, it } from 'vitest';
import type { CandidateInputs } from '../providers/candidates/types';
import { weightsMenuOf } from './weightsMenu';

type InputsParams = {
  readonly over?: Partial<CandidateInputs>;
};

const inputsOf = ({ over = {} }: InputsParams = {}): CandidateInputs => ({
  defaultProvider: 'anthropic',
  connected: ['anthropic', 'codex'],
  rule: 'order',
  room: {
    anthropic: { usedPercent: 85, isEstimated: false },
    codex: { usedPercent: 10, isEstimated: false },
  },
  ...over,
});

type LineParams = {
  readonly menu: string;
  readonly weight: string;
};

const weightLineOf = ({ menu, weight }: LineParams): string =>
  menu.split('\n').find((line) => line.startsWith(weight)) ?? '';

describe('the weights menu of a Lead turn', () => {
  it('lists the three weights heaviest first, each with its default effort', () => {
    const menu = weightsMenuOf({ inputs: inputsOf() });
    const weights = menu
      .split('\n')
      .slice(1)
      .map((line) => line.split(' ')[0]);

    expect(weights).toEqual(['heavy', 'standard', 'light']);
    expect(weightLineOf({ menu, weight: 'heavy' })).toContain('default effort high');
    expect(weightLineOf({ menu, weight: 'standard' })).toContain('default effort medium');
    expect(weightLineOf({ menu, weight: 'light' })).toContain('default effort medium');
  });

  it('names a model of each weight on each provider that can run, with the room it has', () => {
    const heavy = weightLineOf({ menu: weightsMenuOf({ inputs: inputsOf() }), weight: 'heavy' });

    expect(heavy).toContain('on Claude');
    expect(heavy).toContain('on Codex');
    expect(heavy).toContain('85% used');
    expect(heavy).toContain('10% used');
  });

  it('lists the efforts a model offers one by one and never as a range', () => {
    const menu = weightsMenuOf({ inputs: inputsOf() });

    expect(menu).toMatch(/efforts [a-z]+, [a-z]+/);
    expect(menu).not.toMatch(/low to max/i);
    expect(menu).not.toMatch(/\bto max\b/i);
  });

  it('says a provider at its limit is out of room and lists no effort for it', () => {
    const menu = weightsMenuOf({ inputs: inputsOf({ over: { coolingDown: ['codex'] } }) });
    const heavy = weightLineOf({ menu, weight: 'heavy' });

    expect(heavy).toContain('Codex is cooling down after a limit.');
    expect(heavy).not.toContain('on Codex');
  });

  it('says so when no model of a weight can run now', () => {
    const menu = weightsMenuOf({ inputs: inputsOf({ over: { connected: [] } }) });

    expect(weightLineOf({ menu, weight: 'heavy' })).toContain('no model can run now');
  });

  it('never lists a provider that is not connected', () => {
    const menu = weightsMenuOf({ inputs: inputsOf({ over: { connected: ['anthropic'] } }) });

    expect(menu).not.toContain('on Codex');
    expect(menu).not.toContain('Codex is');
  });

  it('never ties writing to a provider', () => {
    expect(weightsMenuOf({ inputs: inputsOf() })).not.toContain('A writer runs on');
  });

  it('asks a reviewer and a planner at standard with effort high, so a forgotten effort is not silent', () => {
    expect(weightsMenuOf({ inputs: inputsOf() })).toContain(
      'A reviewer and a planner are standard with effort high',
    );
  });

  it('gives one effort line per job: low for a simple local write, the default for a lookup', () => {
    const menu = weightsMenuOf({ inputs: inputsOf() });

    expect(menu).toContain('A simple local write is light or standard with effort low');
    expect(menu).toContain('a diagnosis or a lookup uses the default effort');
    expect(menu).toContain('A reviewer and a planner are standard with effort high');
  });
});
