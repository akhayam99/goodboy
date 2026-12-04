import { brandId, type AgentId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { mergeQueuedSummarizerEntries } from './mergeQueuedSummarizerEntries';

describe('mergeQueuedSummarizerEntries', () => {
  it('keeps the agent of merged turns only when one agent wrote them all', () => {
    const turn = (agentId: string) => ({
      turnInput: `${agentId} input`,
      turnOutput: `${agentId} output`,
      workingDir: null,
      oversizeRetried: false,
      agentId: brandId<AgentId>({ value: agentId }),
    });

    expect(mergeQueuedSummarizerEntries({ entries: [turn('plan'), turn('plan')] }).agentId).toBe(
      'plan',
    );
    expect(
      mergeQueuedSummarizerEntries({ entries: [turn('plan'), turn('build')] }).agentId,
    ).toBeUndefined();
  });

  it('merges the queued turns into one pass instead of running one pass per turn', () => {
    const merged = mergeQueuedSummarizerEntries({
      entries: [
        {
          turnInput: 'first input',
          turnOutput: 'first output',
          workingDir: null,
          oversizeRetried: false,
        },
        {
          turnInput: 'second input',
          turnOutput: 'second output',
          workingDir: null,
          oversizeRetried: false,
        },
      ],
    });

    expect(merged.turnInput).toBe('Turn 1:\nfirst input\n\n---\n\nTurn 2:\nsecond input');
    expect(merged.turnOutput).toBe('Turn 1:\nfirst output\n\n---\n\nTurn 2:\nsecond output');
  });

  it('drops the oldest turns behind a note once the merged text passes the budget', () => {
    const big = 'x'.repeat(15_000);
    const merged = mergeQueuedSummarizerEntries({
      entries: [
        { turnInput: big, turnOutput: big, workingDir: null, oversizeRetried: false },
        { turnInput: big, turnOutput: big, workingDir: null, oversizeRetried: false },
        {
          turnInput: 'latest input',
          turnOutput: 'latest output',
          workingDir: null,
          oversizeRetried: false,
        },
      ],
    });

    expect(merged.turnInput).toContain('earlier turn');
    expect(merged.turnInput).toContain('latest input');
    expect(merged.turnInput).not.toContain(big);
  });

  it('keeps the user origin of a turn merged with an agent turn', () => {
    const merged = mergeQueuedSummarizerEntries({
      entries: [
        {
          turnInput: 'Never touch ledger-core.',
          turnOutput: 'out a',
          workingDir: null,
          oversizeRetried: false,
          leadSource: 'user',
        },
        {
          turnInput: 'Scout 1 finished',
          turnOutput: 'out b',
          workingDir: null,
          oversizeRetried: false,
          leadSource: 'agent',
        },
      ],
    });

    expect(merged.leadSource).toBe('user');
    expect(merged.turnInput).toBe(
      'Turn 1 (user):\nNever touch ledger-core.\n\n---\n\nTurn 2 (agent):\nScout 1 finished',
    );
  });
});
