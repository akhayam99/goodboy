import { describe, expect, it } from 'vitest';
import type { AutoPhase } from '@goodboy/db';
import {
  FIXTURE_ROOT,
  FIXTURE_SESSION,
  FIXTURE_TREE,
  aView,
} from '../../auto/testing/autoViewFixtures';
import type { WorkLead } from '../../../store/slices/work/state';
import { sessionLeadOf, type SessionLeadState } from './sessionLeadOf';

type LeadParams = Readonly<{
  phase: AutoPhase;
}>;

const leadOf = ({ phase }: LeadParams): WorkLead => ({
  treeId: FIXTURE_TREE,
  sessionId: FIXTURE_SESSION,
  sessionGoal: 'HBL-417',
  projectId: 'project-ledger-core',
  branches: ['hl/ledger'],
  projectIds: ['project-ledger-core'],
  places: [{ projectId: 'project-ledger-core', branch: 'hl/ledger' }],
  view: aView({ phase }),
});

type StateParams = Readonly<{
  leads: ReadonlyArray<WorkLead>;
}>;

const stateOf = ({ leads }: StateParams): SessionLeadState => ({
  workLeads: leads,
  sessionPhaseRuns: {},
});

describe('sessionLeadOf', () => {
  it('finds the Lead of the session while it rests or works', () => {
    expect(
      sessionLeadOf({
        state: stateOf({ leads: [leadOf({ phase: 'done' })] }),
        sessionId: FIXTURE_SESSION,
      }),
    ).toMatchObject({
      rootAgentId: FIXTURE_ROOT,
      sessionId: FIXTURE_SESSION,
    });
    expect(
      sessionLeadOf({
        state: stateOf({ leads: [leadOf({ phase: 'answering' })] }),
        sessionId: FIXTURE_SESSION,
      }),
    ).not.toBeNull();
  });

  it.each(['finished', 'stopped'] as const)('finds none once the Lead is %s', (phase) => {
    expect(
      sessionLeadOf({ state: stateOf({ leads: [leadOf({ phase })] }), sessionId: FIXTURE_SESSION }),
    ).toBeNull();
  });

  it('finds none when the Lead belongs to another session', () => {
    expect(
      sessionLeadOf({
        state: stateOf({
          leads: [{ ...leadOf({ phase: 'done' }), sessionId: JSON.parse('"session-other"') }],
        }),
        sessionId: FIXTURE_SESSION,
      }),
    ).toBeNull();
  });
});
