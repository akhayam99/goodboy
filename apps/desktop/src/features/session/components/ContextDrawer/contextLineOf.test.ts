import { describe, expect, it } from 'vitest';
import { EVERYTHING } from './contextReadersOf';
import { contextLineOf } from './contextLineOf';

const SCOUT = { ...EVERYTHING, key: 'scout', gets: 'The Scout gets' };

type TokensParams = {
  readonly tokens: number;
};

const lineOf = ({ tokens }: TokensParams): string =>
  contextLineOf({ reader: SCOUT, tokens, phase: 'idle', age: null });

describe('contextLineOf', () => {
  it.each([
    { tokens: 7, shown: '7' },
    { tokens: 846, shown: '850' },
    { tokens: 1_846, shown: '1,800' },
  ])('says about $shown for $tokens', ({ tokens, shown }) => {
    expect(lineOf({ tokens })).toContain(`about ${shown} tokens.`);
  });
});
