import { describe, expect, it } from 'vitest';
import { currentStepOf } from './currentStepOf';

describe('currentStepOf', () => {
  it.each(['agent.close', 'agent.markAutoFinished'])('sends %s to Mark done', (commandId) => {
    const step = { commandId, args: { agent: { spoken: 'the reviewer' } } };

    expect(currentStepOf({ step })).toEqual({ ...step, commandId: 'agent.done' });
  });

  it('leaves every other command alone', () => {
    const step = { commandId: 'agent.reopen', args: {} };

    expect(currentStepOf({ step })).toEqual(step);
  });
});
