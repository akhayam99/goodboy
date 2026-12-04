import { describe, expect, it, vi } from 'vitest';
import { Summarizer } from './client';
import { SUMMARIZER_LEAD_SYSTEM_PROMPT } from './leadPrompt';
import { SUMMARIZER_SYSTEM_PROMPT } from './prompt';

type InvokeParams = {
  readonly answer: unknown;
};

const invokeOf = ({ answer }: InvokeParams) =>
  vi.fn().mockResolvedValue({
    stdout: JSON.stringify({ result: JSON.stringify(answer), subtype: 'success' }),
    stderr: '',
    exitCode: 0,
  });

type ArgsParams = {
  readonly args: Readonly<Record<string, unknown>>;
};

const calledWithArgs = ({ args }: ArgsParams) =>
  expect.objectContaining({ args: expect.objectContaining(args) });

describe('Lead notes summarizer', () => {
  it('asks for constraints and failures, not learned, state and next', async () => {
    const invokeFn = invokeOf({ answer: { upserts: [], decisionOps: [] } });
    const summarizer = new Summarizer({ providerId: 'anthropic', invokeFn });

    await summarizer.summarize({
      prevSlots: [],
      turnInput: 'q',
      turnOutput: 'a',
      isLead: true,
      lockedKeys: ['goal'],
    });

    expect(invokeFn).toHaveBeenCalledWith(
      expect.anything(),
      calledWithArgs({
        args: {
          systemPrompt: SUMMARIZER_LEAD_SYSTEM_PROMPT,
          userMessage: expect.stringContaining('goal (yours, do not emit): (empty)'),
        },
      }),
    );
    expect(SUMMARIZER_LEAD_SYSTEM_PROMPT).toContain('`#### Constraints` and `#### Failed`');
    expect(SUMMARIZER_LEAD_SYSTEM_PROMPT).toContain('"newGoal"');
  });

  it('keeps the normal prompt for a session that is not a Lead', async () => {
    const invokeFn = invokeOf({ answer: { upserts: [], decisionOps: [] } });
    const summarizer = new Summarizer({ providerId: 'anthropic', invokeFn });

    await summarizer.summarize({ prevSlots: [], turnInput: 'q', turnOutput: 'a' });

    expect(invokeFn).toHaveBeenCalledWith(
      expect.anything(),
      calledWithArgs({ args: { systemPrompt: SUMMARIZER_SYSTEM_PROMPT } }),
    );
  });

  it('reads newGoal from a turn and ignores it on a consolidation pass', async () => {
    const answer = { upserts: [], decisionOps: [], newGoal: ' Add invoices to Harborline. ' };
    const summarizer = new Summarizer({ providerId: 'anthropic', invokeFn: invokeOf({ answer }) });

    const turn = await summarizer.summarize({
      prevSlots: [],
      turnInput: 'q',
      turnOutput: 'a',
      isLead: true,
    });
    const consolidation = await summarizer.summarize({
      prevSlots: [],
      turnInput: '',
      turnOutput: '',
      mode: 'consolidate',
      isLead: true,
    });

    expect(turn.delta.newGoal).toBe('Add invoices to Harborline.');
    expect(consolidation.delta.newGoal).toBeUndefined();
  });

  it('has no newGoal when the answer carries none', async () => {
    const summarizer = new Summarizer({
      providerId: 'anthropic',
      invokeFn: invokeOf({ answer: { upserts: [], decisionOps: [] } }),
    });

    const result = await summarizer.summarize({ prevSlots: [], turnInput: 'q', turnOutput: 'a' });

    expect(result.delta.newGoal).toBeUndefined();
  });
});
