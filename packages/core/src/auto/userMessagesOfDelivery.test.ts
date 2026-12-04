import { describe, expect, it } from 'vitest';
import { USER_MESSAGES_HEADER } from './delivery';
import { userMessagesOfDelivery } from './userMessagesOfDelivery';

describe('userMessagesOfDelivery', () => {
  it('returns what the user wrote and leaves the rest of the delivery out', () => {
    const text = `STATE OF THIS CONVERSATION\nNo agent is open.\n\n${USER_MESSAGES_HEADER}\n1. The user wrote:\nAdd invoices to Harborline.\n  message id: m1`;

    expect(userMessagesOfDelivery({ text })).toBe(
      '1. The user wrote:\nAdd invoices to Harborline.\n  message id: m1',
    );
  });

  it('is null for a delivery with only results', () => {
    expect(userMessagesOfDelivery({ text: 'RESULTS\n- Scout 1: completed' })).toBeNull();
  });
});
