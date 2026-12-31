import { describe, expect, it } from 'vitest';
import { isBugChannel } from './isBugChannel';

describe('a channel named for bugs', () => {
  it.each([['bug'], ['bugs'], ['team-bugs'], ['prod_alerts'], ['Incidents'], ['segnalazioni']])(
    '%s is one',
    (name) => {
      expect(isBugChannel({ spot: { name, isTalk: false } })).toBe(true);
    },
  );

  it.each([['debugging'], ['payments-api'], ['ladybug-fans'], ['']])('%s is not', (name) => {
    expect(isBugChannel({ spot: { name, isTalk: false } })).toBe(false);
  });

  it('is never a person', () => {
    expect(isBugChannel({ spot: { name: 'Bug', isTalk: true } })).toBe(false);
  });
});
