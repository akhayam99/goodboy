import { describe, expect, it } from 'vitest';
import { brandId, type ArtifactId } from '@goodboy/types';
import { aPlan } from '../../test/planFixtures';
import { aPlanRow, aView } from '../auto/testing/autoViewFixtures';
import { planHandoffOf } from './planHandoffOf';

describe('planHandoffOf', () => {
  it('ends the gap once a step consumed the plan', () => {
    expect(planHandoffOf({ plan: aPlan({ consumptionCount: 1 }) })).toBe('none');
    expect(planHandoffOf({ plan: aPlan({ status: 'consumed' }) })).toBe('none');
  });

  it('has no gap for a plan nobody approved', () => {
    expect(planHandoffOf({ plan: aPlan() })).toBe('none');
  });

  it('reads auto-approved for a plan Auto approved, and none while Auto waits on it', () => {
    const approvedView = aView({ artifacts: [aPlanRow({ approvalState: 'approved' })] });
    const waitingView = aView({ artifacts: [aPlanRow({ approvalState: 'needs_approval' })] });
    const plan = aPlan({ id: brandId<ArtifactId>({ value: 'artifact-plan' }) });
    expect(planHandoffOf({ plan, views: [approvedView] })).toBe('auto-approved');
    expect(planHandoffOf({ plan, views: [waitingView] })).toBe('none');
    expect(
      planHandoffOf({
        plan: aPlan({ id: brandId<ArtifactId>({ value: 'artifact-other' }) }),
        views: [approvedView],
      }),
    ).toBe('none');
    expect(planHandoffOf({ plan: { ...plan, consumptionCount: 1 }, views: [approvedView] })).toBe(
      'none',
    );
  });

  it('has no gap for a plan that was replaced or deleted', () => {
    expect(planHandoffOf({ plan: aPlan({ status: 'superseded' }) })).toBe('none');
    expect(planHandoffOf({ plan: aPlan({ status: 'discarded' }) })).toBe('none');
  });
});
