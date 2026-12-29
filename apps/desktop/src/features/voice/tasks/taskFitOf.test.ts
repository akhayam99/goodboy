import { describe, expect, it } from 'vitest';
import { linearTaskOf } from '../../../test/storyHarness/linearTaskOf';
import { taskAskOf } from './taskAskOf';
import { taskFitOf } from './taskFitOf';

type Params = {
  readonly title: string;
  readonly query: string;
  readonly gloss?: string;
};

const fits = ({ title, query, gloss }: Params): boolean =>
  taskFitOf({
    record: linearTaskOf({ id: '1', identifier: 'NW-1', title, updatedAt: '' }),
    phrases: taskAskOf({ args: { query, ...(gloss === undefined ? {} : { gloss }) } }).phrases,
  }).place !== null;

describe('taskFitOf', () => {
  it.each([
    ['PayoutCard is empty', 'the new payout card'],
    ['payout-card.tsx throws', 'payout cards'],
    ['payoutcard is empty', 'payout card'],
    ['GET /payouts/card fails', 'payout card'],
    ['Esporta le fatture', 'la fattura'],
    ['PayoutCard', 'the card of the payouts'],
    ['Slow query', 'queries'],
    ['One retry too many', 'retries'],
    ['The job stops', 'jobs'],
    ['A box is empty', 'boxes'],
    ['Manca la notifica', 'le notifiche'],
    ['Errore della banca', 'banche'],
    ['The caches grow', 'cache'],
    ['Wrong total, payout_card', 'errori sulla card dei payout'],
  ])('fits "%s" to "%s"', (title, query) => {
    expect(fits({ title, query })).toBe(true);
  });

  it('crosses the language with the English words beside', () => {
    const title = 'InvoiceExport stops halfway';

    expect(fits({ title, query: "l'esportazione delle fatture" })).toBe(false);
    expect(fits({ title, query: "l'esportazione delle fatture", gloss: 'invoice export' })).toBe(
      true,
    );
  });

  it.each([
    ['Discard the draft', 'card'],
    ['State is lost', 'status'],
    ['Careful with the order', 'car'],
    ['The payout list', 'payout card'],
    ['NW-571 is slow', '57'],
  ])('leaves "%s" out of "%s"', (title, query) => {
    expect(fits({ title, query })).toBe(false);
  });
});
