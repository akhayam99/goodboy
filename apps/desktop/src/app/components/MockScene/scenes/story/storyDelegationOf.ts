import type { AutoDelegation } from '@goodboy/db';
import { brandId, type AutoBatchId, type AutoTreeId, type ProviderId } from '@goodboy/types';
import { aDelegation } from '../../../../../features/auto/testing/autoViewFixtures';
import { failoverLineOf } from '../../../../../store/runtime/auto/failover/failoverLineOf';
import { AUTO_PLAN_ID } from '../u24/autoSceneSeed';
import { STORY_CAST, type StoryPart } from './storyCast';
import { storyModelOf } from './storyModelOf';

type Params = {
  readonly part: StoryPart;
  readonly treeId: AutoTreeId;
  readonly state: AutoDelegation['state'];
  readonly provider: ProviderId;
  readonly movedFrom?: ProviderId;
  readonly createdAt: number;
  readonly settledAt?: number;
  readonly verified?: Readonly<Record<string, unknown>>;
};

export const storyDelegationOf = ({
  part,
  treeId,
  state,
  provider,
  movedFrom,
  createdAt,
  settledAt,
  verified = {},
}: Params): AutoDelegation => {
  const member = STORY_CAST[part];
  const isSettled = settledAt !== undefined;
  const base = aDelegation({
    key: `story-${part}`,
    role: member.role,
    state,
    outcome: isSettled ? 'completed' : null,
    batch: member.batch,
    reason: member.task,
    model: storyModelOf({ provider, tier: member.tier }),
    effort: 'medium',
    settledAt: settledAt ?? null,
    reviseOf: part === 'revise' ? AUTO_PLAN_ID : null,
    baseRevision: part === 'revise' ? 1 : null,
    routing: {
      provider,
      ...(movedFrom !== undefined && {
        failovers: [
          failoverLineOf({
            roleLabel: member.name,
            from: movedFrom,
            to: provider,
            failure: 'usage_limit',
          }),
        ],
      }),
    },
    result: isSettled
      ? {
          declared: { summary: member.summary },
          verified: {
            changedFiles: member.files.map((path) => ({ path, ownership: 'attempt' })),
            checks: [],
            ...verified,
          },
          cost: { usd: 0.21, basis: 'reported' },
        }
      : null,
  });
  return {
    ...base,
    treeId,
    childAgentId: member.id,
    batchId: brandId<AutoBatchId>({ value: member.batch }),
    request: { ...base.request, task: member.task },
    target: { mountName: member.mount },
    createdAt,
  };
};
