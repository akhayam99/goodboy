import { describe, expect, it } from 'vitest';
import { parseEnglishSlug } from './parseEnglishSlug';

type ParseParams = {
  readonly answer: string;
  readonly goal: string;
};

const parse = ({ answer, goal }: ParseParams): string | null =>
  parseEnglishSlug({
    providerId: 'anthropic',
    stdout: JSON.stringify({ result: answer }),
    goal,
  });

describe('parseEnglishSlug', () => {
  it('puts the ticket of the goal in front of the answer', () => {
    expect(
      parse({ answer: 'add-invoices-section', goal: 'NW-1619 aggiungere la sezione fatture' }),
    ).toBe('nw-1619-add-invoices-section');
  });

  it('moves a ticket the model left in the middle to the front', () => {
    expect(
      parse({ answer: 'add-nw-1619-invoices-section', goal: 'NW-1619 aggiungere fatture' }),
    ).toBe('nw-1619-add-invoices-section');
  });

  it('does not take a longer number for the ticket of the goal', () => {
    expect(parse({ answer: 'fix-nw-16190-orders-table', goal: 'NW-1619 sistemare ordini' })).toBe(
      'nw-1619-fix-nw-16190-orders-table',
    );
  });

  it('keeps every ticket of the goal once', () => {
    expect(
      parse({ answer: 'merge-two-orders-tables', goal: 'NW-12 e NW-13 unire le tabelle' }),
    ).toBe('nw-12-nw-13-merge-two-orders-tables');
  });
});
