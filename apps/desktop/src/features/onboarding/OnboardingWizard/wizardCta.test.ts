// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { wizardCta } from './wizardCta';
import type { WizardStepId } from './wizardSteps';

type Params = Partial<Parameters<typeof wizardCta>[0]> & {
  readonly step: WizardStepId;
};

const ctaOf = ({ step, ...rest }: Params) =>
  wizardCta({ step, mode: 'full', readyCount: 1, hasFailed: false, ...rest });

describe('wizardCta', () => {
  it('pins one label per step, and Skip on First session only', () => {
    expect(ctaOf({ step: 'agents' })).toEqual({ primary: 'Continue', skip: null, reason: null });
    expect(ctaOf({ step: 'workspace' })).toEqual({ primary: null, skip: null, reason: null });
    expect(ctaOf({ step: 'tools' })).toEqual({ primary: 'Continue', skip: null, reason: null });
    expect(ctaOf({ step: 'first-session' })).toEqual({
      primary: 'Start',
      skip: 'Skip',
      reason: null,
    });
  });

  it('says why Continue is off with no ready agent', () => {
    expect(ctaOf({ step: 'agents', readyCount: 0 }).reason).toBe(
      'Get one agent ready to continue.',
    );
  });

  it('asks for the default while several agents are ready and none is picked', () => {
    expect(ctaOf({ step: 'agents', readyCount: 2, isDefaultOpen: true }).reason).toBe(
      'Make one agent the default to continue.',
    );
  });

  it('relabels the primary Retry after a failure', () => {
    expect(ctaOf({ step: 'agents', hasFailed: true }).primary).toBe('Retry');
  });

  it('closes a single step with Done', () => {
    expect(ctaOf({ step: 'tools', mode: 'single' }).primary).toBe('Done');
  });

  it('never offers a skip word on Tools: Continue with nothing connected is the skip', () => {
    expect(ctaOf({ step: 'tools', readyCount: 0 }).skip).toBeNull();
  });
});
