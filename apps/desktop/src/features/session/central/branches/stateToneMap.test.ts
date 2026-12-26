import { describe, expect, it } from 'vitest';
import type { Tone } from '@goodboy/ui';
import type { SessionAttentionReason } from '@goodboy/types';
import {
  PULL_REQUEST_PRESENTATION,
  type PullRequestPresentationState,
} from '../../../../shared/utils/pullRequestPresentation';
import { pullRequestStateToneOf } from '../../../branch/pullRequestStateToneOf';
import { ATTENTION_REASON_META, STAGE_TONE } from '../../session-stage';
import { WORK_STATE_TONE, type WorkState } from '../../../../shared/utils/workStateTone';
import type { BranchState } from './branchStateTone';

const EXPECTED_TONE: Readonly<Record<WorkState, Tone>> = {
  unread: 'neutral',
  rebasing: 'info',
  gone: 'warning',
  'nothing-committed': 'neutral',
  'not-pushed': 'neutral',
  'no-request': 'neutral',
  draft: 'draft',
  open: 'success',
  'checks-running': 'info',
  'checks-failing': 'danger',
  'in-review': 'success',
  'changes-requested': 'warning',
  conflicts: 'warning',
  approved: 'success',
  ready: 'success',
  queued: 'warning',
  merged: 'merged',
  closed: 'danger',
  running: 'info',
  'needs-you': 'warning',
  failed: 'danger',
  idle: 'neutral',
};

const REQUEST_PAIRS: ReadonlyArray<readonly [PullRequestPresentationState, BranchState]> = [
  ['none', 'no-request'],
  ['draft', 'draft'],
  ['open', 'open'],
  ['approved', 'approved'],
  ['queued', 'queued'],
  ['merged', 'merged'],
  ['closed', 'closed'],
];

const REASON_PAIRS: ReadonlyArray<readonly [SessionAttentionReason, BranchState]> = [
  ['ci-failed', 'checks-failing'],
  ['changes-requested', 'changes-requested'],
  ['pr-approved', 'approved'],
  ['pr-queued', 'queued'],
];

describe('one tone per state', () => {
  it('paints every branch state with its one tone', () => {
    expect(WORK_STATE_TONE).toEqual(EXPECTED_TONE);
  });

  it('walks every pull request state', () => {
    expect(REQUEST_PAIRS.map(([state]) => state).sort()).toEqual(
      Object.keys(PULL_REQUEST_PRESENTATION).sort(),
    );
  });

  it.each(REQUEST_PAIRS)(
    'paints the pull request state %s like the branch state %s',
    (state, branchState) => {
      const tone = WORK_STATE_TONE[branchState];
      expect(PULL_REQUEST_PRESENTATION[state].tone).toBe(tone);
      expect(pullRequestStateToneOf({ state }).tone).toBe(tone);
    },
  );

  it.each(REASON_PAIRS)(
    'paints the attention reason %s like the branch state %s',
    (reason, branchState) => {
      expect(ATTENTION_REASON_META[reason].tone).toBe(WORK_STATE_TONE[branchState]);
    },
  );

  it('gives the lanes of the Board the colour of the state they hold', () => {
    expect(STAGE_TONE).toEqual({
      attention: WORK_STATE_TONE['needs-you'],
      running: WORK_STATE_TONE.running,
      review: WORK_STATE_TONE['in-review'],
      building: WORK_STATE_TONE.idle,
      done: WORK_STATE_TONE.merged,
    });
  });

  it('keeps violet for merged and red for closed, which ended without it', () => {
    expect(WORK_STATE_TONE.merged).toBe('merged');
    expect(WORK_STATE_TONE.closed).toBe('danger');
  });
});
