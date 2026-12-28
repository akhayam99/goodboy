// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mailMoneyWayOf } from '../rules/mailMoneyWayOf';
import { moneyFactOf } from './moneyFactOf';
import { mailMessageOf } from './testing/mailMessageOf';
import { mailPlacesOf } from './testing/mailPlacesOf';

const PAY = { from: 'service@acmepay.example', name: 'Acme Pay' };
const MINUS = '\u2212';

describe('a mail about money that moved', () => {
  it.each([
    ['Hai ricevuto 48,00 € da Dana Ortiz', 'Il denaro è nel tuo saldo.', '+48.00 €'],
    ['Dana Ortiz sent you 48.00 EUR', 'The money is in your balance.', '+48.00 €'],
    ['Hai inviato 20,00 € a Dana Ortiz', 'È arrivato?', `${MINUS}20.00 €`],
    ['You sent 20.00 EUR to Dana Ortiz', 'Did it arrive?', `${MINUS}20.00 €`],
    ['Payment confirmation', 'Your payment of 12.50 EUR went through.', `${MINUS}12.50 €`],
    ['Conferma di pagamento', 'Il pagamento di 12,50 € è andato a buon fine.', `${MINUS}12.50 €`],
    ['Your payout is on the way', '120.00 EUR will arrive on Monday.', '+120.00 €'],
    ['Hai ricevuto denaro', 'Dana Ortiz ti ha inviato 48,00 €.', '+48.00 €'],
    ['Receipt for your payment', 'You paid 12.50 EUR to Cascadia.', `${MINUS}12.50 €`],
    ['You paid 24.90 € to Acme Cloud', 'Unsubscribe', `${MINUS}24.90 €`],
    ['Bonifico ricevuto', 'Hai ricevuto un bonifico di 200,00 € da Dana Ortiz.', '+200.00 €'],
    ['Zahlungseingang', 'Sie haben 48,00 € von Dana Ortiz erhalten.', '+48.00 €'],
    ['Ihre Zahlung an Cascadia', 'Sie haben 20,00 € an Cascadia gezahlt.', `${MINUS}20.00 €`],
    ['Vous avez reçu 48,00 €', 'Dana Ortiz vous a envoyé 48,00 €.', '+48.00 €'],
    ['Votre paiement à Cascadia', 'Vous avez payé 20,00 € à Cascadia.', `${MINUS}20.00 €`],
    ['Has recibido 48,00 €', 'Dana Ortiz te ha enviado 48,00 €.', '+48.00 €'],
    ['Has enviado 20,00 € a Dana Ortiz', 'Gracias.', `${MINUS}20.00 €`],
  ])('is good to know: %s', async (subject, text, big) => {
    const [place, ...others] = await mailPlacesOf({
      messages: [mailMessageOf({ ...PAY, subject, text })],
    });

    expect(others).toEqual([]);
    expect(place?.group).toBe('Good to know');
    expect(place?.entry.fact?.big).toBe(big);
  });

  it('leaves a person who asks about money in For you', async () => {
    const [place] = await mailPlacesOf({
      messages: [
        mailMessageOf({
          from: 'dana.ortiz@fjord.example',
          name: 'Dana Ortiz',
          subject: 'Payment for the slides',
          text: 'I sent you 48 € yesterday. Can you check it?',
        }),
      ],
    });

    expect(place?.group).toBe('For you');
  });
});

describe('which way the money went', () => {
  it.each([
    ['in', 'You have received a payment'],
    ['in', "You've got money"],
    ['in', 'Your refund of 24.90 € has been issued'],
    ['in', 'Payment received from Dana Ortiz'],
    ['in', 'Ti abbiamo rimborsato 12,00 €'],
    ['in', 'Accredito di 1.200,00 €'],
    ['in', 'Dana Ortiz hat Ihnen 48,00 € gesendet'],
    ['in', 'Gutschrift über 30,00 €'],
    ['in', 'Ihre Auszahlung ist unterwegs'],
    ['in', 'Virement reçu'],
    ['in', 'Votre remboursement de 12,00 € a été effectué'],
    ['in', 'Transferencia recibida'],
    ['in', 'Reembolso de 12,00 € realizado'],
    ['out', 'You paid Harborline $1,200.50'],
    ['out', 'Thank you for your order'],
    ['out', 'We received your payment'],
    ['out', 'Your card was charged 9.90 €'],
    ['out', 'Dana Ortiz received 20.00 € from you'],
    ['out', 'Ricevuta del tuo pagamento a favore di Cascadia'],
    ['out', 'Addebito di 24,90 €'],
    ['out', 'Bonifico eseguito'],
    ['out', 'Hai pagato 12,50 € a Cascadia'],
    ['out', 'Sie haben 20,00 € an Dana Ortiz gesendet'],
    ['out', 'Wir haben Ihre Zahlung erhalten'],
    ['out', 'Vous avez payé 9,90 € à Cascadia'],
    ['out', 'Reçu de votre paiement'],
    ['out', 'Has pagado 9,90 € a Cascadia'],
    ['out', 'Hemos recibido tu pago'],
    [null, 'You received this mail because you have an account'],
    [null, 'Our refund policy changed'],
    [null, 'Un remboursement de 12,00 € vous attend'],
    [null, 'Reembolso de 12,00 €'],
    [null, 'Refunds within 30 days'],
    [null, 'You received a €10 voucher'],
    [null, 'You have received a payment request of 20.00 €'],
    [null, 'Hai ricevuto questa email perché sei iscritto'],
    [null, 'Non hai ricevuto 20,00 €?'],
    [null, 'Your payment of 20.00 € failed'],
    [null, 'Payment received'],
    [null, 'Total 12.00 €'],
  ])('is %s for "%s"', (way, line) => {
    expect(mailMoneyWayOf({ subject: line, text: '' })).toBe(way);
    expect(mailMoneyWayOf({ subject: 'A note', text: `Hello Robin,\n${line}` })).toBe(way);
  });

  it.each([
    ['You received this mail because you have an account.', `${MINUS}24.90 €`],
    ['See our refund policy. Refunds take 14 days.', `${MINUS}24.90 €`],
    ['Your refund of 5.00 € has been issued.', '24.90 €'],
  ])('never puts a plus on a payment made, with "%s" at the end', (end, big) => {
    const message = mailMessageOf({
      ...PAY,
      subject: 'Acme Cloud',
      text: `You paid 24.90 € to Acme Cloud.\n\n${end}`,
    });

    expect(moneyFactOf({ message, isDue: false })?.big).toBe(big);
  });

  it('names nobody when it cannot tell', () => {
    const message = mailMessageOf({ ...PAY, subject: 'Receipt 12', text: 'Total 12.00 €' });

    expect(moneyFactOf({ message, isDue: false })).toEqual({
      big: '12.00 €',
      small: 'Receipt 12',
      step: null,
    });
  });
});

describe('the deadline of an account', () => {
  it.each([
    'Verify your developer account by January 3',
    'Verify your Acme Cloud account by January 3',
    'Verify your account by January 3',
    'Verify your developer account no later than January 3',
    'Verify your developer account (deadline January 3rd)',
    'Verifica il tuo account (scadenza 3 gennaio)',
    'Vérifiez votre compte avant le 3 janvier',
  ])('waits for you: %s', async (subject) => {
    const [place] = await mailPlacesOf({
      messages: [
        mailMessageOf({
          from: 'no-reply-dev@apps.acme.example',
          name: 'Acme Store Team',
          subject,
          text: 'Your apps will be taken down after that day.',
        }),
      ],
    });

    expect(place?.group).toBe('For you');
  });

  it('is not a way to do it', async () => {
    const [place] = await mailPlacesOf({
      messages: [
        mailMessageOf({
          from: 'no-reply@acme.example',
          subject: 'New device',
          text: 'You can verify your account by clicking on your picture.',
        }),
      ],
    });

    expect(place?.group).toBe('Notices');
  });
});

describe('a first mail of a person', () => {
  const LINKS = Array.from({ length: 9 }, (_, index) => `https://fjord.example/${index}`).join(
    '\n',
  );

  it.each([
    [
      'a call to book',
      `Can you look?\n\nDana\nBook a call: https://cal.example/dana?a=1\n${LINKS}`,
    ],
    ['a case study', `Can you look?\n\nDana Ortiz\nRead our latest case study\n${LINKS}`],
    ['a question in the signature', 'Can you look?\n\nDana Ortiz\nQuestions? Book a call'],
    ['both', 'Can you look?\n\nDana Ortiz\nBook a call or read our case study'],
    ['a few minutes', 'Do you have 15 minutes on Monday to talk about it?'],
    ['Italian minutes', 'Hai quindici minuti lunedì per parlarne?'],
  ])('waits for you with %s in it', async (_, text) => {
    const [place] = await mailPlacesOf({
      messages: [
        mailMessageOf({
          from: 'dana.ortiz@fjord.example',
          name: 'Dana Ortiz',
          subject: 'A question on ledger-core',
          text: `Hi Robin, your export fails for us. ${text}`,
        }),
      ],
    });

    expect(place?.group).toBe('For you');
  });

  it.each([
    'We help companies like yours. Can we book a call?',
    'We help teams ship faster. Do you have 15 minutes on Monday?',
    'I came across your profile. Are you open to new roles?',
    'Bumping this. Book a quick demo with us.',
  ])('is put away when it only sells: %s', async (text) => {
    const [place] = await mailPlacesOf({
      messages: [
        mailMessageOf({
          from: 'kim@unknown.example',
          name: 'Kim Olsen',
          subject: 'Quick idea',
          text: `Hi Robin. ${text}`,
        }),
      ],
    });

    expect(place?.group).toBe('Everything else');
  });
});
