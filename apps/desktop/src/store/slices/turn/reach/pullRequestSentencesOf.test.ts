import { describe, expect, it } from 'vitest';
import { pullRequestSentencesOf } from './pullRequestSentencesOf';

const decisiveOf = (text: string): boolean =>
  pullRequestSentencesOf({ text }).some(({ isDecisive }) => isDecisive);

describe('pullRequestSentencesOf', () => {
  it.each([
    'open a PR',
    'please open a draft PR',
    'apri una PR in bozza',
    'Can you open a PR?',
    'puoi aprire una PR per ledger-core?',
    'potresti per favore creare la PR',
  ])('reads an instruction or a polite request to publish as decisive: %s', (text) => {
    expect(decisiveOf(text)).toBe(true);
  });

  it.each([
    'Did you open a PR?',
    'Explain how to open a PR',
    'How to open a PR for Harborline',
    'Can you explain how to open a PR?',
    'hai aperto una PR?',
    'spiega come si apre una PR',
    'Is the PR open',
  ])('does not read a question or how-to as decisive: %s', (text) => {
    expect(decisiveOf(text)).toBe(false);
  });

  it.each([
    'Do not open a PR',
    'non aprire una PR',
    'Non creare mai una pull request',
    'crea il branch senza aprire una PR',
  ])('reads a refusal as a refusal: %s', (text) => {
    expect(pullRequestSentencesOf({ text })[0]?.isRefused).toBe(true);
  });
});
