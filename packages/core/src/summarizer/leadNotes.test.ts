import { describe, expect, it } from 'vitest';
import { Summarizer, type SummarizerDeps } from './client';
import { SUMMARIZER_LEAD_SYSTEM_PROMPT } from './leadPrompt';
import { SUMMARIZER_SYSTEM_PROMPT } from './prompt';

type Capture = {
  args: Record<string, unknown> | undefined;
};

const capturingInvoke =
  ({
    capture,
    answer,
  }: {
    readonly capture: Capture;
    readonly answer: unknown;
  }): SummarizerDeps['invokeFn'] =>
  async <T>(_cmd: string, args?: Record<string, unknown>): Promise<T> => {
    capture.args = args?.['args'] as Record<string, unknown> | undefined;
    return {
      stdout: JSON.stringify({ result: JSON.stringify(answer), subtype: 'success' }),
      stderr: '',
      exitCode: 0,
    } as T;
  };

describe('Lead notes summarizer', () => {
  it('asks for constraints and failures, not learned, state and next', async () => {
    const capture: Capture = { args: undefined };
    const summarizer = new Summarizer({
      providerId: 'anthropic',
      invokeFn: capturingInvoke({ capture, answer: { upserts: [], decisionOps: [] } }),
    });

    await summarizer.summarize({
      prevSlots: [],
      turnInput: 'q',
      turnOutput: 'a',
      isLead: true,
      lockedKeys: ['goal'],
    });

    expect(capture.args?.['systemPrompt']).toBe(SUMMARIZER_LEAD_SYSTEM_PROMPT);
    expect(SUMMARIZER_LEAD_SYSTEM_PROMPT).toContain('`#### Constraints` and `#### Failed`');
    expect(SUMMARIZER_LEAD_SYSTEM_PROMPT).toContain('"newGoal"');
    expect(String(capture.args?.['userMessage'])).toContain('goal (yours, do not emit): (empty)');
  });

  it('keeps the normal prompt for a session that is not a Lead', async () => {
    const capture: Capture = { args: undefined };
    const summarizer = new Summarizer({
      providerId: 'anthropic',
      invokeFn: capturingInvoke({ capture, answer: { upserts: [], decisionOps: [] } }),
    });

    await summarizer.summarize({ prevSlots: [], turnInput: 'q', turnOutput: 'a' });

    expect(capture.args?.['systemPrompt']).toBe(SUMMARIZER_SYSTEM_PROMPT);
  });

  it('reads newGoal from a turn and ignores it on a consolidation pass', async () => {
    const answer = { upserts: [], decisionOps: [], newGoal: ' Add invoices to Harborline. ' };
    const capture: Capture = { args: undefined };
    const summarizer = new Summarizer({
      providerId: 'anthropic',
      invokeFn: capturingInvoke({ capture, answer }),
    });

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
    const capture: Capture = { args: undefined };
    const summarizer = new Summarizer({
      providerId: 'anthropic',
      invokeFn: capturingInvoke({ capture, answer: { upserts: [], decisionOps: [] } }),
    });

    const result = await summarizer.summarize({ prevSlots: [], turnInput: 'q', turnOutput: 'a' });

    expect(result.delta.newGoal).toBeUndefined();
  });
});
