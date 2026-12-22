import { describe, expect, it, vi } from 'vitest';
import { parseDecideAction } from './parseDecideAction';
import { sendToAgent } from './sendToAgent';
import { clearSendSequences, sendSequenceOf } from './sendSequence';
import { AGENT, SESSION, WORKSPACE, buildTestStore } from './testing/decideTestKit';

const actionOf = () => {
  const action = parseDecideAction({
    raw: {
      kind: 'sendToAgent',
      actionId: 'send-1',
      workspaceId: WORKSPACE,
      sessionId: SESSION,
      agentId: AGENT,
      seenVersion: '0',
      text: 'Use the retry window',
    },
  });
  if (action?.kind !== 'sendToAgent') {
    throw new Error('the send action did not parse');
  }
  return action;
};

describe('a message sent from the phone to a child that is still working', () => {
  it('is queued for the end of its turn instead of reporting a send that never happened', async () => {
    clearSendSequences();
    const enqueueAgentMessage = vi.fn(async () => true);
    const kit = buildTestStore({
      state: {
        enqueueAgentMessage,
        agentQueue: {},
        drainAgentQueue: vi.fn(async () => undefined),
        sendTurn: vi.fn(async () => ({ blockedOverBudget: false, isChildBusy: true })),
      },
    });

    const result = await sendToAgent({
      action: actionOf(),
      getStore: () => kit.store,
      ports: kit.ports,
    });

    expect(result.kind).toBe('done');
    expect(enqueueAgentMessage).toHaveBeenCalledWith({
      turn: expect.objectContaining({ agentId: AGENT, content: 'Use the retry window' }),
    });
    expect(sendSequenceOf({ agentId: AGENT })).not.toBe('0');
  });

  it('fails and keeps the sequence when the queue cannot save it', async () => {
    clearSendSequences();
    const kit = buildTestStore({
      state: {
        enqueueAgentMessage: vi.fn(async () => false),
        agentQueue: {},
        drainAgentQueue: vi.fn(async () => undefined),
        sendTurn: vi.fn(async () => ({ blockedOverBudget: false, isChildBusy: true })),
      },
    });

    const result = await sendToAgent({
      action: actionOf(),
      getStore: () => kit.store,
      ports: kit.ports,
    });

    expect(result.kind).toBe('failed');
    expect(sendSequenceOf({ agentId: AGENT })).toBe('0');
  });
});

describe('a message sent from the phone to a Lead whose branch is finished', () => {
  it('says it waits, and a second send of the same version is refused', async () => {
    clearSendSequences();
    const kit = buildTestStore({
      state: {
        sendTurn: vi.fn(async () => ({ blockedOverBudget: false, isBranchHeld: true })),
      },
    });

    const result = await sendToAgent({
      action: actionOf(),
      getStore: () => kit.store,
      ports: kit.ports,
    });
    const again = await sendToAgent({
      action: actionOf(),
      getStore: () => kit.store,
      ports: kit.ports,
    });

    expect(result).toEqual({
      kind: 'failed',
      error: 'Your message is waiting. Choose where it goes.',
    });
    expect(again.kind).toBe('refused');
  });
});
