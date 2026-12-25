import { describe, expect, it } from 'vitest';
import type { StepStatus } from '../../commands/plan';
import { stepsEndOf } from './stepsEndOf';

const step = (text: string, status: StepStatus) => ({ text, status });

describe('how a phrase says it ended', () => {
  it('says the result, not a count', () => {
    expect(stepsEndOf({ steps: [step('Merge payments-api#318', 'done')] })).toBe(
      'Merged payments-api#318.',
    );
    expect(
      stepsEndOf({
        steps: [step('Merge payments-api#318', 'done'), step('Open Calendar', 'done')],
      }),
    ).toBe('Merged payments-api#318 and opened Calendar.');
  });

  it('says what landed first, then what did not', () => {
    expect(
      stepsEndOf({
        steps: [
          step('Merge payments-api#318', 'done'),
          step('Merge ledger-core#57', 'failed'),
          step('Open Calendar', 'skipped'),
        ],
      }),
    ).toBe('Merged payments-api#318. 1 step failed. 1 step skipped.');
  });

  it('counts the steps that have no words', () => {
    expect(stepsEndOf({ steps: [step('Your open tasks', 'done')] })).toBe('1 step done.');
  });
});
