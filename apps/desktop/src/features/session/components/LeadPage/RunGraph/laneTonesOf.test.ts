import { describe, expect, it } from 'vitest';
import {
  AT,
  gAgent,
  gDelegation,
  gResult,
  gRootAgent,
  gView,
  graphOf,
} from '../../../../auto/testing/runGraphFixtures';
import { agentToneOf } from '../../../agentKindTone';
import { laneTonesOf } from './laneTonesOf';

describe('laneTonesOf', () => {
  it('tints a lane by the role of the agent that opened it, not by its children', () => {
    const view = gView({
      delegations: [
        gDelegation({ key: 'b', role: 'implementer', at: AT + 1, runId: 'run-1' }),
        gDelegation({ key: 'c', role: 'reviewer', at: AT + 2, runId: 'run-2' }),
      ],
      results: [gResult({ runId: 'run-2', key: 'b', role: 'implementer' })],
    });
    const graph = graphOf({
      view,
      agents: [
        gRootAgent(),
        gAgent({ key: 'b', kind: 'implementer' }),
        gAgent({ key: 'c', kind: 'reviewer' }),
      ],
    });
    const parent = graph.rows.find((row) => row.role === 'implementer');
    const tones = laneTonesOf({ rows: graph.rows });
    expect(parent === undefined ? null : tones.get(parent.key)).toBe(
      agentToneOf({ kind: 'implementer' }),
    );
    expect(agentToneOf({ kind: 'implementer' })).not.toBe(agentToneOf({ kind: 'reviewer' }));
  });
});
