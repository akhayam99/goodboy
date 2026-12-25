import { describe, expect, it } from 'vitest';
import { doingTextOf } from './doingTextOf';

describe('what Goodboy does now', () => {
  it.each([
    ['Merge payments-api#318', 'Merging payments-api#318'],
    ['Run the tests in ledger-core', 'Running the tests in ledger-core'],
    ['Stop the Lead of notify-relay', 'Stopping the Lead of notify-relay'],
    ['Send to the Lead: done', 'Sending to the Lead: done'],
    ['Reply on the thread', 'Replying on the thread'],
  ])('says "%s" as "%s"', (text, doing) => {
    expect(doingTextOf({ text })).toBe(doing);
  });

  it('has no words for a line that opens with no verb it knows', () => {
    expect(doingTextOf({ text: 'Your open tasks' })).toBeNull();
    expect(doingTextOf({ text: 'Merge' })).toBeNull();
  });
});
