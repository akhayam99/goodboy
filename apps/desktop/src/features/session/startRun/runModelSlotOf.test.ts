// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { agentRoutingOfPin } from './runModelPin';
import {
  AUTO_AGENT_SLOT,
  ORCHESTRATOR_SLOT,
  runModelSlotKeyOf,
  runModelSlotOf,
} from './runModelSlotOf';
import { runRouteOf, type RunRouteFacts } from './runRouteOf';

const FACTS: RunRouteFacts = {
  text: '',
  presets: [],
  lastPresetId: null,
  hasTask: false,
  mountCount: 1,
  pullRequest: null,
  fileCount: 0,
};

type TextParams = {
  readonly text: string;
};

const routeOf = ({ text }: TextParams) => runRouteOf({ facts: { ...FACTS, text } });

describe('runModelSlotOf', () => {
  it('puts a task with an end on the Lead', () => {
    expect(runModelSlotOf({ result: routeOf({ text: 'center every member page' }) })).toEqual(
      AUTO_AGENT_SLOT,
    );
  });

  it('puts a question on the Lead', () => {
    expect(
      runModelSlotOf({ result: routeOf({ text: 'Which notify-relay handler fires twice?' }) }),
    ).toEqual(AUTO_AGENT_SLOT);
  });

  it('puts a role name typed with an at sign on the Lead', () => {
    expect(runModelSlotOf({ result: routeOf({ text: '@Scout list the pages' }) })).toEqual(
      AUTO_AGENT_SLOT,
    );
  });

  it('keys each slot apart', () => {
    const keys = [
      ORCHESTRATOR_SLOT,
      AUTO_AGENT_SLOT,
      { kind: 'agent' as const, agentKind: 'scout' as const },
    ].map((slot) => runModelSlotKeyOf({ slot }));
    expect(new Set(keys).size).toBe(3);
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
