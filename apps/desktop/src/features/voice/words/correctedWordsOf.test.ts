// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { correctedWordsOf } from './correctedWordsOf';
import { everydayWordsOf } from './everydayWordsOf';

type CorrectParams = {
  readonly said: string;
  readonly left: string;
  readonly before?: string;
  readonly after?: string;
  readonly language?: string;
};

const learnedFrom = ({
  said,
  left,
  before = '',
  after = '',
  language = 'en',
}: CorrectParams): ReadonlyArray<string> =>
  correctedWordsOf({
    value: `${before}${said}${after}`,
    span: { start: before.length, end: before.length + said.length },
    heard: said,
    left,
    language,
    everyday: everydayWordsOf(),
  });

describe('correctedWordsOf', () => {
  it.each([
    ['Please open ledger core today', 'Please open ledger-core today', ['ledger-core']],
    ['We ship to Harbour line on Monday', 'We ship to Harborline on Monday', ['Harborline']],
    ['Send it to north wind now', 'Send it to Northwind now', ['Northwind']],
    ['Restart notify relay now', 'Restart notify-relay now.', ['notify-relay']],
    ['Ask Cascade about the order', 'Ask Cascadia about the order', ['Cascadia']],
    ['The payment API is down again', 'The payments-api is down again', ['payments-api']],
    ['Rename the value to harbor line id', 'Rename the value to harborLineId', ['harborLineId']],
    ['ledger core', 'ledger-core', ['ledger-core']],
  ])('finds the word in %j left as %j', (said, left, words) => {
    expect(learnedFrom({ said, left })).toEqual(words);
  });

  it('finds the word in an Italian sentence', () => {
    expect(
      learnedFrom({
        said: "Apri l'ordine di Arbor line domani",
        left: "Apri l'ordine di Harborline domani",
        language: 'it',
      }),
    ).toEqual(['Harborline']);
  });

  it('finds two words corrected in a long dictation, each once', () => {
    expect(
      learnedFrom({
        said: 'Tell north wind that ledger core is late and that ledger core comes back on Monday',
        left: 'Tell Northwind that ledger-core is late and that ledger-core comes back on Monday',
      }),
    ).toEqual(['Northwind', 'ledger-core']);
  });

  it('finds the word when the person also wrote before and after the dictation', () => {
    expect(
      learnedFrom({
        before: 'Hi all. ',
        said: 'We moved ledger core yesterday.',
        after: ' Bye.',
        left: 'Hello all. We moved ledger-core yesterday. Bye now.',
      }),
    ).toEqual(['ledger-core']);
  });

  it.each([
    ['the text sent as it was', 'open ledger core', 'open ledger core'],
    ['a field that was cleared', 'open ledger core', '  '],
    [
      'a rewrite of more than a third of the words',
      'Please open ledger core today for the team',
      'Could you start ledger-core tomorrow with everyone',
    ],
    [
      'a rewrite around a word that was spelled right',
      'Please open ledger core for Monday with the team',
      'Kindly open ledger-core for tomorrow with our people',
    ],
    ['a whole new sentence', 'Please open ledger core today', 'Lunch is at noon'],
    ['words added inside', 'Open the board of today', 'Open the big Harborline board of today'],
    ['words added around', 'Open the board', 'Harborline: Open the board for Northwind'],
    ['a capital at the start', 'harbor is open', 'Harbor is open'],
    ['a capital in the middle', 'we call acme today', 'we call Acme today'],
    ['punctuation', 'we call today', 'we call, today!'],
    ['an everyday word', 'put it over their please', 'put it over there please'],
    ['an accent in an everyday word', 'la casa e grande e bella', 'la casa \u00e8 grande e bella'],
    ['an accent in a longer word', 'il caffe di oggi', 'il caff\u00e8 di oggi'],
    ['a plural', 'open the Boxer order today', 'open the Boxers order today'],
    ['a plural of a longer name', 'we saw Harborliner today', 'we saw Harborliners today'],
    ['a singular', 'we saw Orders today', 'we saw Order today'],
    ['a verb form', 'we Launched it today', 'we Launching it today'],
    ['an Italian verb form', 'ho Mandato tutto ieri sera', 'ho Mandare tutto ieri sera'],
    ['a lone lower case word', 'the brake is new today', 'the break is new today'],
    ['a word that sounds different', 'we ship to Boston today', 'we ship to Harborline today'],
    ['a number', 'we have for orders today', 'we have 4 orders today'],
    ['a date', 'due the third of may please', 'due the 3-May please'],
    ['an amount', 'it costs ten euro in all', 'it costs 10\u20ac in all'],
    ['a version', 'ship version one two three now', 'ship version 1.2.3 now'],
    ['a link', 'open acme dot com now please', 'open https://acme.com now please'],
    ['a path', 'open source app now please', 'open src/app now please'],
    ['a mail address', 'write to info at acme please', 'write to info@acme.com please'],
    ['a phone number', 'call three three three now', 'call 333-333-3333 now'],
    ['a long code', 'use abba see dee now please', 'use ab8c9d now please'],
    ['a word of two letters', 'we ask Ed about it today', 'we ask Ad about it today'],
    [
      'a word over 40 letters',
      `we open ${'Harbor'.repeat(6)} linen today`,
      `we open ${'Harbor'.repeat(6)}Linen today`,
    ],
  ])('learns nothing from %s', (_, said, left) => {
    expect(learnedFrom({ said, left })).toEqual([]);
  });

  it('learns two letters when both are capitals', () => {
    expect(learnedFrom({ said: 'we ask Q A today', left: 'we ask QA today' })).toEqual(['QA']);
  });

  it('learns nothing when a secret is anywhere in the text', () => {
    const secret = `ghp_${'a1B2'.repeat(9)}`;
    expect(
      learnedFrom({
        said: 'open ledger core today',
        after: ` token ${secret}`,
        left: `open ledger-core today token ${secret}`,
      }),
    ).toEqual([]);
    expect(
      learnedFrom({
        said: 'open ledger core today',
        left: `open ledger-core today ${secret}`,
      }),
    ).toEqual([]);
  });

  it.each([
    ['en', 'my password is correct horse now', 'my password is CorrectHorse now'],
    ['en', 'the pass phrase is north wind blue', 'the pass phrase is Northwind blue'],
    ['en', 'the pin is blue bird here', 'the pin is BlueBird here'],
    ['it', 'la chiave \u00e8 gatto rosso oggi', 'la chiave \u00e8 GattoRosso oggi'],
    ['es', 'la contrase\u00f1a es gato rojo hoy', 'la contrase\u00f1a es GatoRojo hoy'],
    ['de', 'das Passwort ist blau wal heute', 'das Passwort ist BlauWal heute'],
  ])('learns nothing in [%s] when the text says it holds a secret: %j', (language, said, left) => {
    expect(learnedFrom({ said, left, language })).toEqual([]);
  });

  it('finds the word at the end of a very long text', () => {
    const before = 'word '.repeat(20_000);
    expect(
      learnedFrom({
        before,
        said: 'open ledger core today',
        left: `${before}open ledger-core today`,
      }),
    ).toEqual(['ledger-core']);
  });
});
