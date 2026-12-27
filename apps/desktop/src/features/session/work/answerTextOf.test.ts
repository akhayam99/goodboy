// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { answerTextOf } from './answerTextOf';
import { plainSentenceOf } from './plainSentenceOf';

type LineParams = {
  readonly text: string;
};

const lineOf = ({ text }: LineParams): string | undefined => answerTextOf({ text })?.line;

describe('answerTextOf', () => {
  it('takes the plain sentences the answer starts with', () => {
    expect(
      lineOf({
        text: 'The retry sent a new id. Now each credit keeps it. See src/credits/postCredit.ts.',
      }),
    ).toBe('The retry sent a new id. Now each credit keeps it.');
  });

  it.each([
    ['a commit id', 'Pushed as 4f67ace72a to the branch. The double credit is gone.'],
    ['a path', 'I changed src/credits/postCredit.ts first. The double credit is gone.'],
    ['a branch', 'It is on hl/fix-webhook-idempotency now. The double credit is gone.'],
    ['a command', 'Run `pnpm test credits` to see it. The double credit is gone.'],
    ['a heading', '## Result\n\nThe double credit is gone.'],
    ['a line that only leads on', 'Here is what I did:\n\nThe double credit is gone.'],
    ['a code block', '```ts\nconst id = 1;\n```\nThe double credit is gone.'],
    ['a table', '| a | b |\n|---|---|\nThe double credit is gone.'],
  ])('starts after %s', (_, text) => {
    expect(lineOf({ text })).toBe('The double credit is gone.');
  });

  it.each([
    ['No. It never writes a credit.', 'No. It never writes a credit.'],
    [
      'Not needed. Run `pnpm test`. It never writes a credit.',
      'Not needed. It never writes a credit.',
    ],
    ['Unfortunately. Pushed 4f67ace72a. One is missing now.', 'Unfortunately. One is missing now.'],
    [
      'Done.\n\nPushed 4f67ace72a.\n\nThe double credit is gone.',
      'Done. The double credit is gone.',
    ],
  ])('keeps the short word an answer opens with', (text, line) => {
    expect(lineOf({ text })).toBe(line);
  });

  it('keeps names with a dash, and words with a slash between them', () => {
    const text = 'payments-api and/or ledger-core keep the id.';
    expect(lineOf({ text })).toBe(text);
  });

  it('prefers prose to a list, and reads a list when there is nothing else', () => {
    expect(lineOf({ text: '- The first thing is done.\n\nThe double credit is gone.' })).toBe(
      'The double credit is gone.',
    );
    expect(lineOf({ text: '- The first thing is done.\n- The second waits.' })).toBe(
      'The first thing is done.',
    );
  });

  it('keeps the first sentence when none is plain', () => {
    expect(lineOf({ text: 'Merged as 4f67ace72a.' })).toBe('Merged as 4f67ace72a.');
  });

  it('keeps the whole answer as it was written', () => {
    const text = 'Pushed 4f67ace72a.\n\nThe double credit is gone.\n\n- **One** test.';
    expect(answerTextOf({ text })?.written).toBe(text);
  });

  it('has nothing to say of an answer that is only code', () => {
    expect(answerTextOf({ text: '```ts\nconst id = 1;\n```' })).toBeNull();
    expect(answerTextOf({ text: '   ' })).toBeNull();
  });
});

describe('plainSentenceOf', () => {
  it('gives the one plain sentence of what an agent said', () => {
    const text = 'Read 4f67ace72a. The statement of March is missing. The rest matches.';
    expect(plainSentenceOf({ text })).toBe('The statement of March is missing.');
  });

  it('gives nothing when nothing is plain', () => {
    expect(plainSentenceOf({ text: 'Merged as 4f67ace72a.' })).toBeNull();
    expect(plainSentenceOf({ text: 'Not ok.' })).toBeNull();
  });
});
