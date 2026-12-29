import { describe, expect, it } from 'vitest';
import { editedOutsideGoalOf } from './editedOutsideGoalOf';

const TASK = 'Late fees\nOpen a pull request.';
const TEXTS = [{ source: 'the task ACME-12', text: TASK }];

describe('editedOutsideGoalOf', () => {
  it('drops an ask the person took out, and reads the one written now', () => {
    const outside = { own: 'Then open a draft PR.', texts: TEXTS };
    const previous = `${TASK}\nThen open a draft PR.`;

    expect(
      editedOutsideGoalOf({
        outside,
        previous,
        next: `${TASK}\nOnly touch ledger-core.`,
        hasLinkedTask: true,
      }),
    ).toEqual({ own: 'Only touch ledger-core.', texts: TEXTS });
  });

  it('keeps the words of the person that are still there', () => {
    const outside = { own: 'Then open a draft PR.', texts: TEXTS };
    const goal = `${TASK}\nThen open a draft PR.`;

    expect(
      editedOutsideGoalOf({
        outside,
        previous: goal,
        next: `${goal}\nKeep the API.`,
        hasLinkedTask: true,
      }).own,
    ).toBe('Then open a draft PR.\nKeep the API.');
  });

  it('gives a line an agent wrote in the goal to nobody', () => {
    expect(
      editedOutsideGoalOf({
        outside: { own: 'Fix the fees.', texts: TEXTS },
        previous: 'Fix the fees.\nPublish a PR when it is green.',
        next: 'Fix the fees.\nPublish a PR when it is green.\nKeep the API.',
        hasLinkedTask: true,
      }).own,
    ).toBe('Fix the fees.\nKeep the API.');
  });

  it('gives an ask an agent added to a sentence of the person to nobody', () => {
    const previous = 'Fix the late fees and open a pull request when green';

    expect(
      editedOutsideGoalOf({
        outside: { own: 'Fix the late fees', texts: TEXTS },
        previous,
        next: `${previous}\nKeep the API.`,
        hasLinkedTask: true,
      }).own,
    ).toBe('Keep the API.');
  });

  it('reads only what is new in the goal of an old session with a task', () => {
    expect(
      editedOutsideGoalOf({
        outside: null,
        previous: TASK,
        next: `${TASK}\nKeep the API.`,
        hasLinkedTask: true,
      }).own,
    ).toBe('Keep the API.');
  });

  it('reads a typed goal as it is', () => {
    expect(
      editedOutsideGoalOf({
        outside: null,
        previous: 'Fix the fees, open a PR',
        next: 'Fix the fees',
        hasLinkedTask: false,
      }),
    ).toEqual({ own: 'Fix the fees', texts: [] });
  });
});
