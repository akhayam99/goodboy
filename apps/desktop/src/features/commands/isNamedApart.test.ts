import { describe, expect, it } from 'vitest';
import { isNamedApart } from './isNamedApart';

const GOAL = 'fix webhook retries';

describe('isNamedApart', () => {
  it('never takes the goal itself for the name of a session', () => {
    const name = 'Fix webhook retries';

    expect(isNamedApart({ name, goal: GOAL, said: 'fix webhook retries' })).toBe(false);
    expect(
      isNamedApart({ name, goal: GOAL, said: 'start a run in ledger-core to fix webhook retries' }),
    ).toBe(false);
    expect(
      isNamedApart({ name, goal: GOAL, said: 'fix webhook retries, yes, fix webhook retries' }),
    ).toBe(false);
  });

  it('never takes a word of the goal for the name, even in a long goal', () => {
    const goal = 'add tests for rounding, currency, totals, taxes, refunds and dates in exports';

    expect(isNamedApart({ name: 'Exports', goal, said: goal })).toBe(false);
  });

  it('holds when the session is said as the place, beside the goal', () => {
    expect(
      isNamedApart({
        name: 'Check webhook signatures',
        goal: GOAL,
        said: 'fix webhook retries in check webhook signatures',
      }),
    ).toBe(true);
    expect(
      isNamedApart({
        name: 'Fix webhook retries',
        goal: 'add a test for the rounding',
        said: 'in the fix webhook retries session add a test for the rounding',
      }),
    ).toBe(true);
    expect(
      isNamedApart({
        name: 'Export delle fatture',
        goal: 'aggiungi un test',
        said: 'nella sessione export delle fatture aggiungi un test',
      }),
    ).toBe(true);
    expect(
      isNamedApart({
        name: 'Exports',
        goal: 'add a test',
        said: 'the exports session, add a test',
      }),
    ).toBe(true);
  });

  it('fails when only a part of the name is said, or the name has no word of its own', () => {
    expect(
      isNamedApart({
        name: 'Check webhook signatures',
        goal: GOAL,
        said: 'fix webhook retries in signatures',
      }),
    ).toBe(false);
    expect(
      isNamedApart({ name: 'a session', goal: GOAL, said: 'fix webhook retries in a session' }),
    ).toBe(false);
  });
});
