import { describe, expect, it } from 'vitest';
import { pullRequestSentencesOf } from './pullRequestSentencesOf';

const decisiveOf = (text: string): boolean =>
  pullRequestSentencesOf({ text }).some(({ isDecisive }) => isDecisive);

describe('pullRequestSentencesOf', () => {
  it.each(['open a PR', 'please open a draft PR', 'apri una PR in bozza'])(
    'reads an instruction to publish as decisive: %s',
    (text) => {
      expect(decisiveOf(text)).toBe(true);
    },
  );

  it.each([
    'Did you open a PR?',
    'Explain how to open a PR',
    'How to open a PR for Harborline',
    'Can you open a PR',
    'hai aperto una PR?',
    'spiega come si apre una PR',
    'Is the PR open',
  ])('does not read a question or how-to as decisive: %s', (text) => {
    expect(decisiveOf(text)).toBe(false);
  });

  it('still reads a refusal that starts with do as a refusal', () => {
    expect(pullRequestSentencesOf({ text: 'Do not open a PR' })[0]?.isRefused).toBe(true);
  });
});
