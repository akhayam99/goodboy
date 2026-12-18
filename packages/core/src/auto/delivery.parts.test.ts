import { describe, expect, it } from 'vitest';
import { buildDeliveryParts, buildDeliveryText } from './delivery';
import { leadExchangesBlockOf } from './leadExchangesBlockOf';
import { EMPTY_USER_FACTS } from './outboxPayload';

const input = {
  ledgerBlock: 'Artifacts in this tree, as of 2026-11-26T10:00:00.000Z.\nNone yet.',
  budgetLine: 'Budget for this conversation: 5.00 USD. Spent 0.40 USD.',
  mountsLine: 'MOUNTS: mount-ledger (ledger-core, branch ak/ledger).',
  digestBlock: 'STATE OF THIS CONVERSATION\nNo agent is open.',
  artifactsBlock: '',
  rows: [{ id: 'outbox-1', payload: { kind: 'user', text: 'add tests', facts: EMPTY_USER_FACTS } }],
  childLabels: new Map<string, string>(),
  isRestart: false,
};

describe('the parts of a delivery', () => {
  it('join into the very text a full delivery carries', () => {
    expect(buildDeliveryText(input)).toBe(
      buildDeliveryParts(input)
        .map((part) => part.text)
        .filter((text) => text !== '')
        .join('\n\n'),
    );
  });

  it('carry the whole state every time, whatever was sent before', () => {
    const text = buildDeliveryText({
      ...input,
      rows: [
        { id: 'outbox-2', payload: { kind: 'user', text: 'and docs', facts: EMPTY_USER_FACTS } },
      ],
    });

    expect(text).toContain('and docs');
    expect(text).toContain('Artifacts in this tree');
    expect(text).toContain('MOUNTS:');
    expect(text).toContain('STATE OF THIS CONVERSATION');
    expect(text).toContain('Spent 0.40 USD.');
  });

  it('put the exchanges after the state and before the news', () => {
    const exchangesBlock = leadExchangesBlockOf({
      exchanges: [{ user: 'add the export to ledger-core', reply: 'Scout reads ledger-core.' }],
    });

    const text = buildDeliveryText({ ...input, exchangesBlock });

    expect(text.indexOf('STATE OF THIS CONVERSATION')).toBeLessThan(
      text.indexOf('EARLIER IN THIS CONVERSATION'),
    );
    expect(text.indexOf('EARLIER IN THIS CONVERSATION')).toBeLessThan(
      text.indexOf('MESSAGES FROM THE USER'),
    );
  });
});

describe('the parts of a resumed delivery', () => {
  const resumedInput = {
    ...input,
    exchangesBlock: leadExchangesBlockOf({
      exchanges: [{ user: 'add the export to ledger-core', reply: 'Scout reads ledger-core.' }],
    }),
    asksBlock: 'WHAT THE USER ASKED IN THIS RUN, OLDEST FIRST.\n1. add the export',
    openDigestBlock: 'STATE OF THIS CONVERSATION\nNo agent is open.',
    runLedgerBlock: 'RUN LEDGER\nGOAL: add the export',
  };

  it('keep the news, the budget, the mounts and the ledger last, and drop what the session holds', () => {
    const text = buildDeliveryText({ ...resumedInput, isResumed: true });

    expect(text).toContain('MESSAGES FROM THE USER');
    expect(text).toContain('Spent 0.40 USD.');
    expect(text).toContain('MOUNTS:');
    expect(text).not.toContain('Artifacts in this tree');
    expect(text).not.toContain('EARLIER IN THIS CONVERSATION');
    expect(text).not.toContain('WHAT THE USER ASKED');
    expect(text.endsWith('RUN LEDGER\nGOAL: add the export')).toBe(true);
  });

  it('swap the digest for the one that lists the open agents only', () => {
    const resumed = buildDeliveryText({
      ...resumedInput,
      openDigestBlock: 'STATE OF THIS CONVERSATION\nOpen agents:\nd4 scout running',
      isResumed: true,
    });
    const whole = buildDeliveryText(resumedInput);

    expect(resumed).toContain('d4 scout running');
    expect(resumed).not.toContain('No agent is open.');
    expect(whole).toContain('STATE OF THIS CONVERSATION\nNo agent is open.');
  });

  it('carry the whole state when the turn is not resumed', () => {
    const text = buildDeliveryText(resumedInput);

    expect(text).toContain('Artifacts in this tree');
    expect(text).toContain('EARLIER IN THIS CONVERSATION');
    expect(text).toContain('WHAT THE USER ASKED');
    expect(text.endsWith('RUN LEDGER\nGOAL: add the export')).toBe(true);
  });
});

describe('the last exchanges of the Lead', () => {
  it('keep the last three, oldest first, with the answer of the Lead', () => {
    const block = leadExchangesBlockOf({
      exchanges: ['one', 'two', 'three', 'four'].map((word) => ({
        user: `question ${word}`,
        reply: `answer ${word}`,
      })),
    });

    expect(block).not.toContain('question one');
    expect(block.indexOf('question two')).toBeLessThan(block.indexOf('question four'));
    expect(block).toContain('You answered:\nanswer three');
  });

  it('leave the blocks of the Lead out and cut a long text', () => {
    const block = leadExchangesBlockOf({
      exchanges: [
        {
          user: 'x'.repeat(5_000),
          reply: 'Scout reads it.<<auto>>{"action":"delegate"}<</auto>>',
        },
      ],
    });

    expect(block).toContain('Scout reads it.');
    expect(block).not.toContain('<<auto>>');
    expect(block).not.toContain('delegate');
    expect(block.length).toBeLessThan(2_000);
  });

  it('are empty with no exchange', () => {
    expect(leadExchangesBlockOf({ exchanges: [] })).toBe('');
  });
});
