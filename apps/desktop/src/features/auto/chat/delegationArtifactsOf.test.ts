import { describe, expect, it } from 'vitest';
import { brandId, type ProviderRunId } from '@goodboy/types';
import type { AutoDeliveredResult } from '../../../store/slices/auto-view/state';
import { aDelegation, aView } from '../testing/autoViewFixtures';
import { delegationArtifactsOf } from './delegationArtifactsOf';

const RUN = brandId<ProviderRunId>({ value: 'run-lead-1' });

const delivered = (overrides: Partial<AutoDeliveredResult>): AutoDeliveredResult => ({
  runId: RUN,
  delegationId: 'delegation-reviewer',
  childAgentId: aDelegation({ key: 'reviewer', role: 'reviewer', state: 'settled' }).childAgentId,
  role: 'reviewer',
  provider: 'anthropic',
  model: 'sonnet-5.5',
  outcome: 'completed',
  summary: 'The retry window and the cap look right.',
  outcomeLine: null,
  artifacts: [],
  ...overrides,
});

describe('delegationArtifactsOf', () => {
  it('lists the artifacts a delegation delivered, once', () => {
    const view = aView({
      deliveredResults: [
        delivered({
          artifacts: [
            {
              artifactId: 'report-1',
              kind: 'report',
              title: 'Certify the ledger-core retry',
              revision: 1,
            },
          ],
        }),
      ],
    });

    const links = delegationArtifactsOf({ view, delegationId: 'delegation-reviewer' });

    expect(links.map((link) => [link.artifactId, link.kindLabel, link.title])).toEqual([
      ['report-1', 'Report', 'Certify the ledger-core retry'],
    ]);
  });

  it('lists nothing for a delegation that delivered none or another delegation', () => {
    const view = aView({ deliveredResults: [delivered({})] });

    expect(delegationArtifactsOf({ view, delegationId: 'delegation-reviewer' })).toEqual([]);
    expect(delegationArtifactsOf({ view, delegationId: 'delegation-other' })).toEqual([]);
  });

  it('leaves a plan to its own line in the chat, and links it when no plan is asked', () => {
    const plan = { artifactId: 'plan-1', kind: 'plan', title: 'Credit once', revision: 1 };
    const view = aView({ deliveredResults: [delivered({ artifacts: [plan] })] });
    const delegationId = 'delegation-reviewer';

    expect(delegationArtifactsOf({ view, delegationId })).toEqual([]);
    expect(delegationArtifactsOf({ view: { ...view, level: 5 }, delegationId })).toHaveLength(1);
  });
});
