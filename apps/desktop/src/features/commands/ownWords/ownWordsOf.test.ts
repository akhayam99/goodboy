import { describe, expect, it } from 'vitest';
import SPOKEN from '../../../__tests__/voice/eval/fixtures/voice-own-words.json';
import { ownWordsOf } from './ownWordsOf';

type SpokenCase = {
  readonly id: string;
  readonly said: string;
  readonly before?: ReadonlyArray<string>;
  readonly model: string;
  readonly sent: string;
};

const CASES: ReadonlyArray<SpokenCase> = SPOKEN.cases;

const ONLY = { ordinal: 0, count: 1, isLast: true };

describe('ownWordsOf', () => {
  it.each(CASES)('$id sends what was said', ({ said, before, model, sent }) => {
    expect(ownWordsOf({ text: model, sources: [said, ...(before ?? [])], ...ONLY })?.words).toBe(
      sent,
    );
  });

  it('gives each agent its own part of a phrase for two', () => {
    const said = 'chiedi al Lead di aggiornare il changelog e di al reviewer di guardare i test';
    const partOf = (ordinal: number) =>
      ownWordsOf({
        text: ordinal === 0 ? 'Update the changelog' : 'Look at the tests',
        sources: [said],
        ordinal,
        count: 2,
        isLast: ordinal === 1,
      })?.words;

    expect([partOf(0), partOf(1)]).toEqual(['aggiornare il changelog', 'guardare i test']);
  });

  it('leaves an action for the app out of the message before it', () => {
    const said = 'chiedi al Lead di fare il push e poi ferma il reviewer';

    expect(
      ownWordsOf({ text: 'Push it', sources: [said], ordinal: 0, count: 1, isLast: false })?.words,
    ).toBe('fare il push');
  });

  it('keeps the message whole when an action for the app came before it', () => {
    const said =
      'apri la sessione dei webhook, ferma il reviewer e chiedi al Lead perché la guardia non tiene';

    expect(ownWordsOf({ text: 'Why does the guard fail?', sources: [said], ...ONLY })?.words).toBe(
      'perché la guardia non tiene',
    );
  });

  it('takes the goal of a session from after its project', () => {
    const said = 'avvia una sessione su payments-api per sistemare i retry dei webhook';

    expect(ownWordsOf({ text: 'sistemare i retry dei webhook', sources: [said], ...ONLY })).toEqual(
      { words: 'sistemare i retry dei webhook', said, isCopied: true },
    );
  });
});
