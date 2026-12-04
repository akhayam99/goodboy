import { USER_MESSAGES_HEADER } from '@goodboy/core/auto';
import { describe, expect, it } from 'vitest';
import { summarizerSourceOf } from './summarizerSourceOf';

const DELIVERY = `STATE OF THIS CONVERSATION\nNo agent is open.\n\n${USER_MESSAGES_HEADER}\n1. The user wrote:\nKeep ledger-core untouched.`;

describe('summarizerSourceOf', () => {
  it('reads only the user messages of a Lead delivery', () => {
    expect(
      summarizerSourceOf({
        isLeadTurn: true,
        userTurnText: DELIVERY,
        resolvedPrompt: 'whole prompt',
      }),
    ).toEqual({ turnInput: '1. The user wrote:\nKeep ledger-core untouched.', leadSource: 'user' });
  });

  it('marks a Lead delivery with only results as an agent turn', () => {
    expect(
      summarizerSourceOf({
        isLeadTurn: true,
        userTurnText: 'RESULTS\n- Scout 1: completed',
        resolvedPrompt: 'whole prompt',
      }),
    ).toEqual({ turnInput: 'whole prompt', leadSource: 'agent' });
  });

  it('marks a child turn as an agent turn even when its text names user messages', () => {
    expect(
      summarizerSourceOf({ isLeadTurn: false, userTurnText: DELIVERY, resolvedPrompt: 'brief' }),
    ).toEqual({ turnInput: 'brief', leadSource: 'agent' });
  });
});
