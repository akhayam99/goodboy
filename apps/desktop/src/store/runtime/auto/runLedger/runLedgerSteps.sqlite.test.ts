import { beforeAll, describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { AUTO_SEED_ROOT, AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { traceSegmentsOf } from '../../../../features/auto/chat/trace/traceSegmentsOf';
import { aView } from '../../../../features/auto/testing/autoViewFixtures';
import { aLeadPlanRow, aStep } from '../../../../features/auto/testing/traceFixtures';
import { planRunStepsOf } from '../../../../features/session/components/LeadPage/LeadSteps/planRunStepsOf';
import {
  autoTurnEndsWithBlock,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';
import { runLedgerBlockOf } from './runLedgerBlockOf';

const TITLES = { '1': 'Cap the retries', '2': 'Tell the relay' };
const STEPS = Object.entries(TITLES).map(([id, title]) => ({ id, title }));

const FIRST = aStep({ key: 'a', step: '1', planRevision: 1 });
const NOTED: AutoDelegation = { ...FIRST, reason: 'delivered_with_note' };
const FAILED = aStep({ key: 'a', step: '1', planRevision: 1, outcome: 'failed' });

type ReadParams = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

let world: RuntimeWorld;

const ledgerOf = ({ delegations }: ReadParams): Promise<string> =>
  runLedgerBlockOf({
    db: world.state.world.db,
    tree: { id: world.treeId, sessionId: AUTO_SEED_SESSION, rootAgentId: AUTO_SEED_ROOT },
    delegations,
  });

const firstStepOf = async ({ delegations }: ReadParams): Promise<string> =>
  /^- 1 Cap the retries: (.+)$/m.exec(await ledgerOf({ delegations }))?.[1] ?? '';

const pageStepsOf = ({ delegations }: ReadParams): ReadonlyArray<string> => {
  const view = aView({ artifacts: [aLeadPlanRow({ revision: 1, steps: STEPS })], delegations });
  const [segment] = traceSegmentsOf({ view });
  return segment === undefined
    ? []
    : planRunStepsOf({ trace: segment.model, dropped: [], askingIds: [] }).rows.map(
        (row) => row.state,
      );
};

beforeAll(async () => {
  world = await makeRuntimeWorld({ capUsd: 10 });
  await userSays({ world, id: 'outbox-user-1', text: 'cap the retries of ledger-core' });
  await autoTurnEndsWithBlock({
    world,
    block: {
      action: 'plan',
      title: 'Credit retry',
      approach: 'Change the ledger first, then the relay that reads it.',
      steps: STEPS.map((step) => ({ ...step, task: `${step.title} in ledger-core.`, after: [] })),
    },
  });
});

describe('the state of a plan step the Lead reads', () => {
  it.each([
    { name: 'finished', delegations: [FIRST], ledger: 'done', page: 'done' },
    {
      name: 'delivered with a part it could not do',
      delegations: [NOTED],
      ledger: 'not finished',
      page: 'notFinished',
    },
    { name: 'failed', delegations: [FAILED], ledger: 'blocked', page: 'failed' },
    {
      name: 'running',
      delegations: [aStep({ key: 'a', step: '1', planRevision: 1, state: 'running' })],
      ledger: 'running',
      page: 'running',
    },
    { name: 'not taken yet', delegations: [], ledger: 'not started', page: 'waiting' },
  ])('says $ledger for a step that is $name, as the page does', async (row) => {
    expect(await firstStepOf(row)).toBe(row.ledger);
    expect(pageStepsOf(row)[0]).toBe(row.page);
  });

  it('is done once a later agent finished what was left', async () => {
    const later = aStep({ key: 'b', step: '1', planRevision: 1, at: 9_000 });
    const delegations = [NOTED, later];

    expect(await firstStepOf({ delegations })).toBe('done');
    expect(pageStepsOf({ delegations })).toEqual(['done', 'done', 'waiting']);
  });

  it('is not done while one of two agents of the step went back', async () => {
    const other = aStep({ key: 'b', step: '1', planRevision: 1, mount: 'notify-relay' });
    const delegations = [NOTED, other];

    expect(await firstStepOf({ delegations })).toBe('not finished');
    expect(pageStepsOf({ delegations })).toContain('notFinished');
  });

  it('counts the retry of a step, which carries no plan of its own', async () => {
    const retry = aStep({ key: 'b', step: '1', at: 9_000, retryOf: FAILED.id });

    expect(await firstStepOf({ delegations: [FAILED, retry] })).toBe('done');
  });

  it('never calls the delivery itself completed when a part was left', async () => {
    expect(await ledgerOf({ delegations: [NOTED] })).toContain('": not finished');
    expect(await ledgerOf({ delegations: [FIRST] })).toContain('": completed');
  });
});
