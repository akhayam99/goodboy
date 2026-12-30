// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { seededTitleOf } from './seededTitleOf';

const GOAL_SEED = 'Slack messages\n\nAda: lunch at the corner place?\n\nRobin: at one';
const NEWER_SEED = 'The last 2 Slack messages\n\nRobin: at one\n\nAda: see you there';

type TitleParams = {
  readonly goal: string;
  readonly seeds?: ReadonlyArray<string>;
};

const titleOf = ({ goal, seeds = [GOAL_SEED] }: TitleParams) =>
  seededTitleOf({ goal, seeds, seedTitle: 'Slack messages' });

describe('seededTitleOf', () => {
  it('keeps the title without the words under it', () => {
    expect(titleOf({ goal: GOAL_SEED })).toBe('Slack messages');
    expect(titleOf({ goal: `${GOAL_SEED}\n\nBook a table` })).toBe('Slack messages');
  });

  it('names nobody when only the first line was taken away', () => {
    expect(titleOf({ goal: 'Ada: lunch at the corner place?\n\nRobin: at one' })).toBe(
      'Slack messages',
    );
  });

  it('names nobody when a line of theirs was cut or continued', () => {
    expect(titleOf({ goal: 'lunch at the corner' })).toBe('Slack messages');
    expect(titleOf({ goal: 'Ada: lunch at the corner…' })).toBe('Slack messages');
    expect(titleOf({ goal: 'Ada: lunch at the ...' })).toBe('Slack messages');
    expect(titleOf({ goal: '…' })).toBe('Slack messages');
    expect(titleOf({ goal: 'Ada: lunch at the corner place? Book it' })).toBe('Slack messages');
  });

  it('names nobody when a newer message came while the goal was edited', () => {
    expect(
      titleOf({
        goal: 'Ada: lunch at the corner place?\n\nBook a table',
        seeds: [GOAL_SEED, NEWER_SEED],
      }),
    ).toBe('Slack messages');
  });

  it('takes the first line the person wrote', () => {
    expect(titleOf({ goal: `Book a table for two\n\n${GOAL_SEED}` })).toBe('Book a table for two');
    expect(titleOf({ goal: GOAL_SEED.replace('messages', 'messages about Friday') })).toBe(
      'Slack messages about Friday',
    );
  });

  it('proposes nothing where the goal is no secret', () => {
    expect(seededTitleOf({ goal: GOAL_SEED, seeds: [GOAL_SEED], seedTitle: null })).toBeNull();
  });
});
