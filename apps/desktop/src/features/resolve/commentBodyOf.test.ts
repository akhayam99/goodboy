import { describe, expect, it } from 'vitest';
import { commentBodyOf } from './commentBodyOf';

describe('commentBodyOf', () => {
  it('drops severity tags and bot footers and keeps the words of the comment', () => {
    const body = [
      '_⚠️ Potential issue_ | _🟠 Major_',
      '',
      'Round per currency in ledger-core.',
      '',
      '---',
      '',
      'Powered by northwind-bot',
    ].join('\n');

    expect(commentBodyOf({ text: body })).toBe('Round per currency in ledger-core.');
  });

  it('keeps a fenced block whole, even a line that reads like boilerplate', () => {
    const body = ['Use this:', '```', 'Powered by acme', '```'].join('\n');

    expect(commentBodyOf({ text: body })).toBe(body);
  });

  it('keeps a four backtick block whole when it holds a three backtick fence', () => {
    const body = ['Example:', '````', '```', 'Powered by acme', '```', '````'].join('\n');

    expect(commentBodyOf({ text: body })).toBe(body);
  });

  it('keeps a plain comment as it is', () => {
    expect(commentBodyOf({ text: 'Rename `shouldRetry`.\n\nKeep the default.' })).toBe(
      'Rename `shouldRetry`.\n\nKeep the default.',
    );
  });
});
