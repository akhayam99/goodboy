import { describe, expect, it } from 'vitest';
import { textLanguageOf } from './textLanguageOf';

describe('textLanguageOf', () => {
  it.each([
    ['Come stai? Qui abbiamo fatto tutto?', 'it'],
    ['Bene, grazie! Non ancora tutto: due sessioni ti aspettano e tre sono in review.', 'it'],
    ['La sessione "Fix the rounding drift" è ancora aperta, il Lead non ha finito.', 'it'],
    ['Quanta quota mi resta questa settimana?', 'it'],
    ['Two sessions are waiting for you and three are in review.', 'en'],
    ['I opened Correggi i pagamenti doppi, the session the Lead works in.', 'en'],
    ['Hay dos sesiones que esperan y todo está bien.', 'es'],
    ['Il y a deux sessions et la branche est prête pour vous.', 'fr'],
    ['Zwei Sitzungen warten noch auf dich, der Rest ist fertig.', 'de'],
  ])('reads "%s" as %s', (text, language) => {
    expect(textLanguageOf({ text })).toBe(language);
  });

  it.each(['', 'ok', 'payments-api', 'ledger-core #42', 'Fatto.'])(
    'leaves "%s" to the language of the conversation',
    (text) => {
      expect(textLanguageOf({ text })).toBeNull();
    },
  );
});
