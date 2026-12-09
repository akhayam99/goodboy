// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { agentRoutingOfPin } from './runModelPin';
import { AUTO_AGENT_SLOT, runModelSlotKeyOf } from './runModelSlotOf';

describe('runModelSlotKeyOf', () => {
  it('keys each slot apart', () => {
    const keys = [AUTO_AGENT_SLOT, { kind: 'agent' as const, agentKind: 'scout' as const }].map(
      (slot) => runModelSlotKeyOf({ slot }),
    );
    expect(new Set(keys).size).toBe(2);
  });
});

describe('runModelPin', () => {
  const pin = { provider: 'anthropic', model: 'claude-opus-5-5', effort: 'high' } as const;

  it('hands the Auto agent the pin as its routing', () => {
    expect(agentRoutingOfPin({ pin })).toEqual({
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      effort: 'high',
    });
  });
});
