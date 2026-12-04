import { leadSummaryOf } from '@goodboy/core/context';
import { brandId, type Agent, type AgentId, type ContextSlot } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { describe, expect, it } from 'vitest';
import { leadAgentsLineOf, leadNoteRowsOf, leadNoteWriteOf } from './leadNotesRowsOf';

const slots: ReadonlyArray<ContextSlot> = [
  { key: 'goal', value: 'Pause a subscription in payments-api', enabled: true },
  { key: 'open_questions', value: '- Which tiers?', enabled: true },
  {
    key: 'last_output_summary',
    value: leadSummaryOf({ constraints: '- no ledger-core', failed: '- retry: doubled' }),
    enabled: true,
  },
];

type AgentParams = Readonly<{
  kind: string;
  isChild: boolean;
}>;

const agent = ({ kind, isChild }: AgentParams): Agent =>
  anAgent({ kind, ...(isChild && { parentAgentId: brandId<AgentId>({ value: 'root' }) }) });

describe('leadNoteRowsOf', () => {
  it('lists the five headings with their text', () => {
    const rows = leadNoteRowsOf({ slots });

    expect(rows.map((row) => row.heading)).toEqual([
      'Goal',
      'Decided',
      'Constraints you stated',
      'Open questions',
      'What failed and why',
    ]);
    expect(rows[2]?.text).toBe('- no ledger-core');
    expect(rows[4]?.text).toBe('- retry: doubled');
    expect(rows[3]?.text).toBe('- Which tiers?');
  });
});

describe('leadNoteWriteOf', () => {
  it('editing Constraints rewrites the summary and keeps What failed', () => {
    const write = leadNoteWriteOf({ slots, heading: 'Constraints you stated', text: '- mine' });

    expect(write).toEqual({
      key: 'last_output_summary',
      value: leadSummaryOf({ constraints: '- mine', failed: '- retry: doubled' }),
      lockedHeading: 'Constraints',
    });
  });

  it('writes Open questions to its own slot', () => {
    expect(leadNoteWriteOf({ slots, heading: 'Open questions', text: '- none' })).toEqual({
      key: 'open_questions',
      value: '- none',
      lockedHeading: null,
    });
  });
});

describe('leadAgentsLineOf', () => {
  it('counts the agents the Lead started by kind', () => {
    const line = leadAgentsLineOf({
      agents: [
        agent({ kind: 'auto', isChild: false }),
        agent({ kind: 'scout', isChild: true }),
        agent({ kind: 'scout', isChild: true }),
        agent({ kind: 'reviewer', isChild: true }),
      ],
    });

    expect(line).toBe('3 agents: 2 scout, 1 reviewer');
  });

  it('says so before any agent ran', () => {
    expect(leadAgentsLineOf({ agents: [agent({ kind: 'auto', isChild: false })] })).toBe(
      'No agent has run yet.',
    );
  });
});
