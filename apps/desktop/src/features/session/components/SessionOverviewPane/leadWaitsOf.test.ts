// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { FIXTURE_ROOT, aDelegation, aPlanRow, aView } from '../../../auto/testing/autoViewFixtures';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { agentFixture } from '../../../../__tests__/helpers/actionFixtures';
import { boardInputsOf } from '../../central/board/boardInputsOf';
import { leadWaitsOf } from './leadWaitsOf';

type WaitsParams = {
  readonly view: AutoTreeView;
  readonly toldAgentIds?: ReadonlySet<string>;
};

const waitsOf = ({ view, toldAgentIds = new Set() }: WaitsParams) =>
  leadWaitsOf({
    leads: boardInputsOf({
      agents: [agentFixture({ id: FIXTURE_ROOT, status: 'running' })],
      questions: [],
      views: [view],
      runTurns: {},
      endedAgentIds: new Set(),
    }).leads,
    views: [view],
    toldAgentIds,
  });

const OPEN_ASK = aDelegation({ key: 'scout', role: 'scout', state: 'awaiting_confirm' });

describe('leadWaitsOf', () => {
  it('gives an ask of the Lead a row, also when the page tells of the Lead already', () => {
    const view = aView({ phase: 'done', delegations: [OPEN_ASK] });

    expect(waitsOf({ view })).toEqual([
      expect.objectContaining({ rootAgentId: FIXTURE_ROOT, title: 'Start the scout?' }),
    ]);
    expect(waitsOf({ view, toldAgentIds: new Set([FIXTURE_ROOT]) })).toHaveLength(1);
  });

  it('leaves a plan to its own row, and a Lead that works or rests alone', () => {
    expect(waitsOf({ view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }) })).toEqual([]);
    expect(waitsOf({ view: aView({ phase: 'deciding' }) })).toEqual([]);
    expect(waitsOf({ view: aView({ phase: 'done' }) })).toEqual([]);
  });
});
