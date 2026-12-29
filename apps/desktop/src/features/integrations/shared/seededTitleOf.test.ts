// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { seededTitleOf } from './seededTitleOf';

const GOAL_SEED = 'Slack messages\n\nAda: lunch?\n\nRobin: at one';

const titleOf = (goal: string) =>
  seededTitleOf({ goal, goalSeed: GOAL_SEED, seedTitle: 'Slack messages' });

describe('seededTitleOf', () => {
  it('keeps the title without the words under it', () => {
    expect(titleOf(GOAL_SEED)).toBe('Slack messages');
    expect(titleOf(`${GOAL_SEED}\n\nBook a table`)).toBe('Slack messages');
  });

  it('names nobody when only the first line was taken away', () => {
    expect(titleOf('Ada: lunch?\n\nRobin: at one')).toBe('Slack messages');
  });

  it('takes the first line the person wrote', () => {
    expect(titleOf(`Book a table for two\n\n${GOAL_SEED}`)).toBe('Book a table for two');
  });

  it('proposes nothing where the goal is no secret', () => {
    expect(seededTitleOf({ goal: GOAL_SEED, goalSeed: GOAL_SEED, seedTitle: null })).toBeNull();
  });
});
