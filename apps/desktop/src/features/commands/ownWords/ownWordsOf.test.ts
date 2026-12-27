import { describe, expect, it } from 'vitest';
import SPOKEN from '../../../__tests__/voice/eval/fixtures/voice-own-words.json';
import { ownWordsOf } from './ownWordsOf';

type SpokenCase = {
  readonly id: string;
  readonly said: string;
  readonly asked?: string;
  readonly model: string;
  readonly sent: string | null;
};

const CASES: ReadonlyArray<SpokenCase> = SPOKEN.cases;

const ONLY = { ordinal: 0, count: 1, isLast: true };

describe('ownWordsOf', () => {
  it.each(CASES)('$id sends what was said', ({ said, asked, model, sent }) => {
    const own = ownWordsOf({
      text: model,
      said,
      ...(asked === undefined ? {} : { askedAbout: asked }),
      ...ONLY,
    });

    expect(own?.words ?? null).toBe(sent);
  });

  it('gives each agent its own part of a phrase for two, and says it was cut', () => {
    const said =
      'chiedi al Lead di aggiornare il changelog e dimmi se manca qualcosa e di al reviewer di guardare i test';
    const partOf = (ordinal: number) => {
      const own = ownWordsOf({
        text: ordinal === 0 ? 'Update the changelog' : 'Look at the tests',
        said,
        ordinal,
        count: 2,
        isLast: ordinal === 1,
        hasStepBefore: ordinal > 0,
      });
      return [own?.words, own?.isCut];
    };

    expect([partOf(0), partOf(1)]).toEqual([
      ['aggiornare il changelog e dimmi se manca qualcosa', true],
      ['guardare i test', true],
    ]);
  });

  it('sends the whole phrase to both when it cannot tell the parts apart', () => {
    const said = 'ask the Lead and the reviewer to look at the tests';

    expect(
      ownWordsOf({ text: 'Look at the tests', said, ordinal: 1, count: 2, isLast: true })?.words,
    ).toBe(said);
  });

  it('leaves an action for the app out, and says it was cut', () => {
    const own = ownWordsOf({
      text: 'Push it',
      said: 'chiedi al Lead di fare il push e poi dimmi se passa e poi ferma il reviewer',
      ordinal: 0,
      count: 1,
      isLast: false,
    });

    expect([own?.words, own?.isCut]).toEqual(['fare il push e poi dimmi se passa', true]);
  });

  it('takes the message after an action for the app that came before it', () => {
    const own = ownWordsOf({
      text: 'Why does the guard fail?',
      said: 'apri la sessione dei webhook, ferma il reviewer e chiedi al Lead perché la guardia non tiene',
      ...ONLY,
      hasStepBefore: true,
    });

    expect([own?.words, own?.isCut]).toEqual(['perché la guardia non tiene', true]);
  });

  it.each([
    [
      'avvia una sessione su payments-api per sistemare i retry e poi dimmi se tiene',
      'sistemare i retry e poi dimmi se tiene',
    ],
    [
      'start a session on payments-api to fix the retries and let me know',
      'fix the retries and let me know',
    ],
    [
      'add a test for the rounding and tell me what broke',
      'add a test for the rounding and tell me what broke',
    ],
  ])('takes the goal of %s from its opening on', (said, words) => {
    expect(ownWordsOf({ text: 'fix the retries', said, ...ONLY })).toMatchObject({
      words,
      isCut: false,
    });
  });

  it('takes the phrase a question was about when a choice was picked', () => {
    expect(
      ownWordsOf({
        text: 'Add a test for the rounding',
        said: 'ledger-core',
        askedAbout: "aggiungi un test per l'arrotondamento",
        isPicked: true,
        ...ONLY,
      })?.words,
    ).toBe("aggiungi un test per l'arrotondamento");
  });
});
