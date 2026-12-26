import { describe, expect, it } from 'vitest';
import { mailTurnOf } from './mailTurnOf';
import { MAIL_CONTEXT } from './testing/MAIL_CONTEXT';
import { mailOf } from './testing/mailOf';

const context = MAIL_CONTEXT;

describe('mailTurnOf', () => {
  it.each([
    ['yours', 'Invoice 2026-118', 'Due on 4 January.'],
    ['yours', 'Sollecito di pagamento', 'Risulta non pagata la bolletta n. 7731.'],
    ['yours', 'Payment failed', 'Update your payment method.'],
    ['done', 'Bolletta di dicembre', "L'addebito avverrà automaticamente."],
    ['done', 'Invoice 2210 (paid)', 'It has been paid automatically.'],
  ])('money is %s: %s', (turn, subject, text) => {
    expect(mailTurnOf({ mails: [mailOf({ subject, text })], kind: 'money', context })).toBe(turn);
  });

  it.each([
    ['yours', '[ALERT] payments-api error rate above 5%', 'Monitor is firing.'],
    ['done', '[RESOLVED] notify-relay alert', 'Back to normal. No action required.'],
    ['done', '[ALERT] another-service is down', ''],
    ['yours', 'Giacenza', 'Il pacco è in giacenza fino al 30/12.'],
    ['done', 'Il tuo pacco è in consegna oggi', ''],
  ])('a notice is %s: %s', (turn, subject, text) => {
    expect(mailTurnOf({ mails: [mailOf({ subject, text })], kind: 'notice', context })).toBe(turn);
  });
});
