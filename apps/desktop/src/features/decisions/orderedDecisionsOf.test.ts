// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ConversationDecision } from './conversationDecision';
import { orderedDecisionsOf } from './orderedDecisionsOf';

const decisionOf = (given: Partial<ConversationDecision> & { readonly id: string }) => ({
  askedAtMs: null,
  isBlocking: false,
  node: null,
  ...given,
});

const limit = decisionOf({ id: 'limit', isBlocking: true });
const retry = decisionOf({ id: 'retry', isBlocking: true, isRetry: true });
const plan = decisionOf({ id: 'plan', askedAtMs: 40 });
const first = decisionOf({ id: 'permission-1', askedAtMs: 10, isAgentAsk: true });
const second = decisionOf({ id: 'permission-2', askedAtMs: 30, isAgentAsk: true });
const push = decisionOf({ id: 'push', askedAtMs: 20 });

const idsOf = (decisions: ReadonlyArray<ConversationDecision>) =>
  orderedDecisionsOf({ decisions }).map(({ id }) => id);

describe('orderedDecisionsOf', () => {
  it('puts a retry first when no agent asks anything', () => {
    expect(idsOf([plan, push, retry])).toEqual(['retry', 'push', 'plan']);
  });

  it('puts what the agents ask before the retry it would undo', () => {
    expect(idsOf([retry, plan, second, push, first])).toEqual([
      'permission-1',
      'push',
      'permission-2',
      'retry',
      'plan',
    ]);
  });

  it('keeps a limit in front of everything, because no answer passes it', () => {
    expect(idsOf([retry, second, limit])).toEqual(['limit', 'permission-2', 'retry']);
  });
});
