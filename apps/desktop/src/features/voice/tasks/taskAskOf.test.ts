import { describe, expect, it } from 'vitest';
import { taskAskOf } from './taskAskOf';

describe('taskAskOf', () => {
  it('asks a plain list when only the noise is left', () => {
    expect(taskAskOf({ args: { query: 'gli ultimi errori di Sentry' } }).phrases).toEqual([]);
  });

  it.each([
    ['NW-42', 'NW-42'],
    ['la issue nw-42', 'nw-42'],
    ['#57', '#57'],
    ['PAYMENTS-API-4K', 'PAYMENTS-API-4K'],
    ['payout-card', null],
    ['the new payout card', null],
  ])('reads "%s" as the code %s', (query, code) => {
    expect(taskAskOf({ args: { query } }).code).toBe(code);
  });

  it('reads open ones of anyone when nothing else is said', () => {
    expect(taskAskOf({ args: { state: 'closed', whose: 'theirs' } })).toMatchObject({
      state: 'open',
      whose: null,
    });
  });
});
