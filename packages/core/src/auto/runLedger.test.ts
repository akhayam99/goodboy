import { describe, expect, it } from 'vitest';
import { AUTO_RUN_LEDGER_CHARS } from './limits';
import { runLedgerOf, type RunLedgerDone, type RunLedgerParams } from './runLedger';

const EMPTY: RunLedgerParams = {
  goal: '',
  steps: [],
  done: [],
  decided: [],
  open: [],
  refused: [],
};

const doneEntry = (index: number): RunLedgerDone => ({
  delegationId: `d${index}`,
  role: 'implementer',
  title: `Retry limit for the ledger part ${index} in payments-api`,
  outcome: `Added the retry limit to the ledger in ledger-core, part ${index}, with a test and a note`,
  artifactIds: [`report-${index}`],
});

describe('the run ledger', () => {
  it('lists the goal, the steps, the finished agents, the decisions, the open questions and the refusals', () => {
    const text = runLedgerOf({
      goal: 'Move the refund totals to payments-api',
      steps: [
        { id: '1', title: 'Backend fix', state: 'done' },
        { id: '2', title: 'Frontend fix', state: 'not started' },
      ],
      done: [doneEntry(2)],
      decided: ['D3 Totals are computed in payments-api'],
      open: ['Which currency rounds the totals?'],
      refused: [
        { code: 'review_small', action: 'delegate', text: 'The change is below the floor.' },
      ],
    });

    expect(text.split('\n')).toEqual([
      'RUN LEDGER',
      'GOAL: Move the refund totals to payments-api',
      'PLAN',
      '- 1 Backend fix: done',
      '- 2 Frontend fix: not started',
      'DONE',
      '- d2 implementer "Retry limit for the ledger part 2 in payments-api": Added the retry limit to the ledger in ledger-core, part 2, with a test and a note [report-2]',
      'DECIDED BY THE USER',
      '- D3 Totals are computed in payments-api',
      'OPEN',
      '- Which currency rounds the totals?',
      'REFUSED',
      '- delegate (review_small): The change is below the floor.',
    ]);
  });

  it('leaves out a section that has nothing in it', () => {
    expect(runLedgerOf(EMPTY)).toBe('RUN LEDGER');
  });

  it('stays inside its budget at 40 finished agents and keeps every open question and refusal', () => {
    const text = runLedgerOf({
      ...EMPTY,
      goal: 'Move the refund totals to payments-api',
      done: Array.from({ length: 40 }, (_, index) => doneEntry(index + 1)),
      open: ['Which currency rounds the totals?', 'Does notify-relay need the new field?'],
      refused: Array.from({ length: 7 }, (_, index) => ({
        code: `code_${index + 1}`,
        action: 'delegate',
        text: 'Not started.',
      })),
    });

    expect(text.length).toBeLessThanOrEqual(AUTO_RUN_LEDGER_CHARS);
    expect(text).toContain('- Which currency rounds the totals?');
    expect(text).toContain('- Does notify-relay need the new field?');
    expect(text).toContain('(code_7)');
    expect(text).toContain('(code_3)');
    expect(text).not.toContain('(code_2)');
  });

  it('keeps the newest finished agents in full and shortens the older ones', () => {
    const text = runLedgerOf({
      ...EMPTY,
      done: Array.from({ length: 40 }, (_, index) => doneEntry(index + 1)),
    });
    const lines = text.split('\n');

    expect(lines.find((line) => line.startsWith('- d40 '))).toContain('[report-40]');
    expect(lines.find((line) => line.startsWith('- d1 '))).toBeUndefined();
    expect(text).toMatch(/- \d+ earlier agents are not listed/);
  });
});
