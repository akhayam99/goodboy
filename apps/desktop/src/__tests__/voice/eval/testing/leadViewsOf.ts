import type { AutoPhase } from '@goodboy/db';
import { brandId, type AgentId, type AutoTreeId, type SessionId } from '@goodboy/types';
import { aTree, aView } from '../../../../features/auto/testing/autoViewFixtures';
import type { evalFixture } from './evalWorld';

type Fixture = ReturnType<typeof evalFixture>;

type Params = {
  readonly fx: Fixture;
};

type LeadParams = {
  readonly sessionId: SessionId;
  readonly slug: string;
  readonly phase: AutoPhase;
  readonly updatedAt: number;
};

const leadViewOf = ({ sessionId, slug, phase, updatedAt }: LeadParams) => ({
  ...aView({ phase }),
  tree: {
    ...aTree({ phase }),
    id: brandId<AutoTreeId>({ value: `tree-${slug}` }),
    rootAgentId: brandId<AgentId>({ value: `agent-lead-${slug}` }),
    sessionId,
    updatedAt,
  },
});

export const leadViewsOf = ({ fx }: Params) => ({
  [fx.s1.id]: [leadViewOf({ sessionId: fx.s1.id, slug: 's1', phase: 'answering', updatedAt: 3 })],
  [fx.s2.id]: [
    leadViewOf({ sessionId: fx.s2.id, slug: 's2-old', phase: 'finished', updatedAt: 1 }),
    leadViewOf({ sessionId: fx.s2.id, slug: 's2-live', phase: 'answering', updatedAt: 2 }),
  ],
});
