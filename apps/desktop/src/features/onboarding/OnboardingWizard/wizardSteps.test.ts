import { describe, expect, it } from 'vitest';
import { currentStepOf, savedWizardStepOf } from './wizardSteps';

describe('the step the page is on', () => {
  it('follows what is there, not where the person stopped', () => {
    type Has = { readonly hasAgent: boolean; readonly hasWorkspace: boolean };
    const at = ({ hasAgent, hasWorkspace }: Has) =>
      currentStepOf({ changing: null, hasAgent, hasWorkspace });
    expect(at({ hasAgent: false, hasWorkspace: false })).toBe('agents');
    expect(at({ hasAgent: false, hasWorkspace: true })).toBe('agents');
    expect(at({ hasAgent: true, hasWorkspace: false })).toBe('workspace');
    expect(at({ hasAgent: true, hasWorkspace: true })).toBe('first-session');
  });

  it('opens a done step again while the person changes it', () => {
    expect(currentStepOf({ changing: 'agents', hasAgent: true, hasWorkspace: true })).toBe(
      'agents',
    );
  });
});

describe('a step saved by an older version', () => {
  it('maps the old ids and drops the ones it does not know', () => {
    expect(savedWizardStepOf({ raw: 'welcome' })).toBe('agents');
    expect(savedWizardStepOf({ raw: 'tools' })).toBe('first-session');
    expect(savedWizardStepOf({ raw: 'workspace' })).toBe('workspace');
    expect(savedWizardStepOf({ raw: 'code-host' })).toBeNull();
    expect(savedWizardStepOf({ raw: null })).toBeNull();
  });
});
