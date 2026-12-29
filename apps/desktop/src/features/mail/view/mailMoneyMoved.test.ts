// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mailMonthTotalOf } from './mailMonthTotalOf';
import { MAIL_NOW, mailMessageOf } from './testing/mailMessageOf';
import { mailPlacesOf } from './testing/mailPlacesOf';
import { MONEY_SUBJECTS } from './testing/MONEY_SUBJECTS';

type ReadParams = {
  readonly from?: string;
  readonly name?: string;
  readonly subject: string;
  readonly text: string;
};

const MINUS = '\u2212';

const readOf = async ({
  from = 'billing@acmepay.example',
  name = 'Acme Pay',
  ...rest
}: ReadParams) => {
  const [place] = await mailPlacesOf({ messages: [mailMessageOf({ from, name, ...rest })] });
  const big = place?.entry.fact?.big ?? '';
  const total =
    place === undefined ? null : mailMonthTotalOf({ rows: [place.entry.row], now: MAIL_NOW });
  return {
    group: place?.group,
    sign: big.startsWith('+') ? '+' : big.startsWith(MINUS) ? '-' : '',
    isCounted: total !== null,
  };
};

const WAITS = { group: 'For you', sign: '', isCounted: false };
const CAME_IN = { group: 'Good to know', sign: '+', isCounted: false };
const WENT_OUT = { group: 'Good to know', sign: '-', isCounted: true };

describe('money that has not moved', () => {
  it.each([
    ['Your payment to Acme is due tomorrow', '24.90 €'],
    ['Your payment to Acme', 'The amount of 24.90 € is due tomorrow.'],
    ['Your payment to Acme', '24.90 €'],
    ['Il tuo pagamento per dicembre scade domani', '24,90 €'],
    ['Ihre Zahlung für Dezember ist fällig', '24,90 €'],
    ['Votre paiement de décembre arrive à échéance', '24,90 €'],
    ['Tu pago de diciembre vence mañana', '24,90 €'],
    ['Action required: your payment to Acme', '24.90 €'],
    ['Azione richiesta: il tuo pagamento a Acme', '24,90 €'],
    ['Action required: your payout of 48.00 EUR', 'Open the app.'],
    ['Your refund needs your bank details', '48.00 EUR'],
    ['Your payment is due tomorrow', '24.90 €. If you have already paid, ignore this mail.'],
    ['Payment received?', 'It should be 24.90 €.'],
  ])('waits for you with no sign: %s / %s', async (subject, text) => {
    expect(await readOf({ subject, text })).toEqual(WAITS);
    expect(await readOf({ subject, text, from: 'no-reply@acmepay.example' })).toEqual(WAITS);
  });

  it('is good to know when it is taken without you', async () => {
    const text = '24.90 € will be charged automatically.';

    expect(await readOf({ subject: 'Your payment is due tomorrow', text })).toEqual({
      ...WAITS,
      group: 'Good to know',
    });
  });

  it('does not say that a refund is to pay', async () => {
    const subject = 'Your refund needs your bank details';
    const [place] = await mailPlacesOf({
      messages: [mailMessageOf({ from: 'billing@acme.example', subject, text: '48.00 EUR' })],
    });

    expect(place?.entry.fact?.small).toBe(subject);
  });
});

describe('money that came in', () => {
  it.each([
    ['Bonifico disposto a tuo favore', '100,00 €'],
    ['Bonifico eseguito a tuo favore', '100,00 €'],
    ['Your payment to Acme was refunded', '48.00 €'],
    ['Il tuo pagamento a Acme è stato rimborsato', '48,00 €'],
    ['Ihre Zahlung an Acme wurde erstattet', '48,00 €'],
    ['Votre paiement à Acme a été remboursé', '48,00 €'],
    ['Tu pago a Acme ha sido reembolsado', '48,00 €'],
    ['Accredito stipendio', '1.850,00 €'],
    ['Your order was cancelled and refunded', '48.00 €'],
    ['Your refund has been issued and will arrive in 5 days', '48.00 €'],
  ])('has a plus and is never counted as spent: %s', async (subject, text) => {
    expect(await readOf({ subject, text })).toEqual(CAME_IN);
    expect(await readOf({ subject, text, from: 'service@acmepay.example' })).toEqual(CAME_IN);
  });
});

describe('money that went out', () => {
  it.each([
    ['Addebito diretto', '24,90 €'],
    ['Bonifico eseguito', '100,00 €'],
    ['Votre paiement à Cascadia', 'Vous avez payé 20,00 € à Cascadia.'],
    ['Payment confirmation', 'Your payment of 12.50 EUR went through.'],
  ])('has a minus and is counted: %s', async (subject, text) => {
    expect(await readOf({ subject, text })).toEqual(WENT_OUT);
    expect(await readOf({ subject, text, from: 'service@acmepay.example' })).toEqual(WENT_OUT);
  });

  it('has no sign and is not counted when both ways are in it', async () => {
    const text = 'You paid 24.90 €.\nYour refund of 24.90 € has been issued.';

    expect(await readOf({ subject: 'Receipt 12', text })).toEqual({
      ...WAITS,
      group: 'Good to know',
    });
  });
});

describe('a question of a company about a payment', () => {
  it.each(['Payment received?', 'Conferma di pagamento', 'Payment sent'])(
    'waits for you: %s',
    async (subject) => {
      const mail = { name: 'Northwind Studio', subject, text: 'Hi Robin, can you confirm?' };

      expect((await readOf({ ...mail, from: 'accounts@northwind.example' })).group).toBe('For you');
      expect((await readOf({ ...mail, from: 'info@northwind.example' })).group).toBe('For you');
    },
  );
});

describe('invented subjects in five languages', () => {
  it.each(MONEY_SUBJECTS)('has the sign "%s": %s', async (sign, subject, text) => {
    expect(await readOf({ subject, text, from: 'no-reply@acmepay.example' })).toMatchObject({
      group: sign === '' ? 'For you' : 'Good to know',
      sign,
    });
  });
});
