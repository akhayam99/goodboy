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
    expect(SUMMARIZER_LEAD_SYSTEM_PROMPT).not.toMatch(/new\s?goal/i);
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

  it('ignores a newGoal field that an old answer still carries', async () => {
    const answer = { upserts: [], decisionOps: [], newGoal: 'Add invoices to Harborline.' };
    const summarizer = new Summarizer({ providerId: 'anthropic', invokeFn: invokeOf({ answer }) });

    const result = await summarizer.summarize({
      prevSlots: [],
      turnInput: 'q',
      turnOutput: 'a',
      isLead: true,
    });

    expect(result.delta).toEqual({ upserts: [], decisionOps: [], standing: null });
  });
});
