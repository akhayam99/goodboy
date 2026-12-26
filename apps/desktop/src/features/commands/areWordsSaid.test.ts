import { describe, expect, it } from 'vitest';
import { areWordsSaid } from './areWordsSaid';

describe('areWordsSaid', () => {
  it('holds for the same words cleaned up', () => {
    expect(
      areWordsSaid({
        text: 'Find everything that is legacy and needs to be resolved in payments-api',
        said: "in the session I'd like to find everything that is legacy and need to be resolved in payments-api",
      }),
    ).toBe(true);
    expect(
      areWordsSaid({
        text: 'Catch up on the refund tests: check that everything is okay, or whether there is still some effort we need to put into the refund tests to move them to production.',
        said: 'I want to catch up on the refund tests and check that everything is okay or we need maybe something to some effort we need to put inside the refund test to move it to production.',
      }),
    ).toBe(true);
  });

  it('fails when an order nobody said was added, or nothing is left to compare', () => {
    expect(
      areWordsSaid({
        text: 'check the refund tests and push them to main',
        said: 'check the refund tests',
      }),
    ).toBe(false);
    expect(areWordsSaid({ text: 'it', said: 'start it' })).toBe(false);
  });
});
