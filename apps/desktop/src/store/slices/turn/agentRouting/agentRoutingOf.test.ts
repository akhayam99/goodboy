// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ProviderRunId } from '@goodboy/types';
import { agentFixture } from '../../../../__tests__/helpers/actionFixtures';
import { aDelegation } from '../../../../features/auto/testing/autoViewFixtures';
import { agentRoutingOf } from './agentRoutingOf';

const CURSOR_RUN = brandId<ProviderRunId>({ value: 'run-cursor' });
const CODEX_RUN = brandId<ProviderRunId>({ value: 'run-codex' });

const MOVED = aDelegation({
  key: 'impl',
  role: 'implementer',
  state: 'running',
  routing: { provider: 'codex', model: 'gpt-5.6-terra', effort: 'medium' },
});

const CHILD = {
  ...agentFixture({ id: MOVED.childAgentId }),
  providerOverride: 'cursor',
  modelOverride: 'sonnet-5.5',
} as const;

const REFUSED = {
  provider: 'cursor',
  model: 'sonnet-5.5',
  effort: null,
  route: null,
} as const;

const WORKING = {
  provider: 'codex',
  model: 'gpt-5.6-terra',
  effort: 'medium',
  route: null,
} as const;

describe('who runs an agent', () => {
  it('is the provider of the turn that runs now, whatever the row says', () => {
    expect(
      agentRoutingOf({
        agent: { ...CHILD, runId: CODEX_RUN },
        delegations: [MOVED],
        runHistory: [CURSOR_RUN, CODEX_RUN],
        records: [],
        liveRouting: { [CURSOR_RUN]: REFUSED, [CODEX_RUN]: WORKING },
      }),
    ).toEqual(WORKING);
  });

  it('follows the recorded move when another window started the newer turn', () => {
    expect(
      agentRoutingOf({
        agent: { ...CHILD, runId: CODEX_RUN },
        delegations: [MOVED],
        runHistory: [CURSOR_RUN],
        records: [],
        liveRouting: { [CURSOR_RUN]: REFUSED },
      }),
    ).toEqual(WORKING);
  });

  it('is the choice of the first turn before any turn ran', () => {
    expect(
      agentRoutingOf({
        agent: CHILD,
        delegations: [],
        runHistory: [],
        records: [],
        liveRouting: {},
      }),
    ).toEqual(REFUSED);
  });
});
