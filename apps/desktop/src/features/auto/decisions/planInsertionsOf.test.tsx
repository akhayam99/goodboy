import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import {
  aDelegation,
  anArtifactRow,
  aPlanRow,
  aView,
  FIXTURE_NOW,
  FIXTURE_SESSION,
} from '../testing/autoViewFixtures';
import { placedBeforeOf } from './placedBeforeOf';
import { planInsertionsOf } from './planInsertionsOf';

const MINUTE = 60_000;

type PlannerParams = {
  readonly key: string;
  readonly at: number;
  readonly revises?: number;
};

const plannerOf = ({ key, at, revises }: PlannerParams): AutoDelegation => ({
  ...aDelegation({ key, role: 'planner', state: 'settled', outcome: 'completed' }),
  createdAt: at - MINUTE,
  settledAt: at,
  ...(revises !== undefined && { reviseOf: 'artifact-plan', baseRevision: revises }),
});

type PlaceParams = {
  readonly view: ReturnType<typeof aView>;
};

const placesOf = ({ view }: PlaceParams) =>
  planInsertionsOf({
    sessionId: FIXTURE_SESSION,
    view,
    onOpenArtifact: () => undefined,
  }).map((insertion) => [insertion.key, insertion.beforeMs]);

describe('where the plan of a run stands in the chat', () => {
  it('stands at the time its Planner finished', () => {
    const view = aView({
      phase: 'waiting',
      artifacts: [aPlanRow()],
      delegations: [plannerOf({ key: 'planner', at: FIXTURE_NOW })],
    });
    expect(placesOf({ view })).toEqual([['plan:artifact-plan', FIXTURE_NOW]]);
  });

  it('keeps the old version as its own line where it was, and the new one after its Planner', () => {
    const view = aView({
      phase: 'waiting',
      artifacts: [aPlanRow({ revision: 2 })],
      delegations: [
        plannerOf({ key: 'planner', at: FIXTURE_NOW }),
        plannerOf({ key: 'revise', at: FIXTURE_NOW + 9 * MINUTE, revises: 1 }),
      ],
    });
    expect(placesOf({ view })).toEqual([
      ['plan:artifact-plan:1', FIXTURE_NOW],
      ['plan:artifact-plan', FIXTURE_NOW + 9 * MINUTE],
    ]);
  });

  it('draws no plan at a level where the plan needs no approval', () => {
    const view = { ...aView({ phase: 'waiting', artifacts: [aPlanRow()] }), level: 5 as const };
    expect(placesOf({ view })).toEqual([]);
  });

  it('leaves other reports out', () => {
    const view = aView({
      artifacts: [anArtifactRow({ id: 'report-1', kind: 'report', title: 'R' })],
    });
    expect(placesOf({ view })).toEqual([]);
  });
});

describe('placedBeforeOf', () => {
  it('uses the time of the ask when no agent owns it', () => {
    expect(placedBeforeOf({ view: aView({}), delegationId: null, askedAtMs: 7 })).toBe(7);
  });

  it('never stands above the group of the agent that asked', () => {
    const planner = plannerOf({ key: 'planner', at: FIXTURE_NOW });
    expect(
      placedBeforeOf({
        view: aView({ delegations: [planner] }),
        delegationId: planner.id,
        askedAtMs: FIXTURE_NOW - 10 * MINUTE,
      }),
    ).toBe(FIXTURE_NOW - MINUTE);
  });
});
