import type { VoiceFocusRef } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { rowsShownOf } from './rowsShownOf';

const PAYMENTS: VoiceFocusRef = { kind: 'project', id: 'p1', label: 'payments-api' };
const LEDGER: VoiceFocusRef = { kind: 'project', id: 'p2', label: 'ledger-core' };

describe('the rows shown under an answer', () => {
  it('drops a lone row that the sentence already names', () => {
    expect(
      rowsShownOf({
        refs: [PAYMENTS],
        rows: [PAYMENTS],
        sentence: 'You work on Payments-API today.',
      }),
    ).toEqual([]);
  });

  it('keeps a lone row the sentence does not name', () => {
    expect(
      rowsShownOf({ refs: [PAYMENTS], rows: [PAYMENTS], sentence: 'One project is open.' }),
    ).toEqual([PAYMENTS]);
  });

  it('keeps two rows even when the sentence names both', () => {
    expect(
      rowsShownOf({
        refs: [PAYMENTS, LEDGER],
        rows: [PAYMENTS, LEDGER],
        sentence: 'payments-api and ledger-core are open.',
      }),
    ).toEqual([PAYMENTS, LEDGER]);
  });

  it('keeps the memory rule when no sentence is given', () => {
    expect(rowsShownOf({ refs: [PAYMENTS], rows: undefined })).toEqual([]);
    expect(rowsShownOf({ refs: [PAYMENTS, LEDGER], rows: undefined })).toEqual([PAYMENTS, LEDGER]);
  });
});
