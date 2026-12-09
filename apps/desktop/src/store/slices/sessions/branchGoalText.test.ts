import { describe, expect, it } from 'vitest';
import { branchGoalText } from './branchGoalText';

describe('branchGoalText', () => {
  it('is empty for the untitled placeholder, with or without a task', () => {
    expect(branchGoalText({ goal: 'Untitled session' })).toBe('');
    expect(branchGoalText({ goal: 'Untitled session', taskIdentifiers: ['NW-1619'] })).toBe('');
  });

  it('drops the task id and the bracket tag from the goal', () => {
    expect(
      branchGoalText({ goal: '[NW-1619] sistemare ordini', taskIdentifiers: ['NW-1619'] }),
    ).toBe('sistemare ordini');
  });
});
