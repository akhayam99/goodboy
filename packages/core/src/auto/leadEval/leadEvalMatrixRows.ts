import { AUTO_LEVELS } from '../level';
import { leadEvalBoundaryParkProbe } from './leadEvalBoundaryParkProbe';
import { leadEvalCrossingHandoverProbe } from './leadEvalCrossingHandoverProbe';
import { leadEvalCrossingSubProbe } from './leadEvalCrossingSubProbe';
import { leadEvalDepsMissingProbe } from './leadEvalDepsMissingProbe';
import { leadEvalDockerOffProbe } from './leadEvalDockerOffProbe';
import { leadEvalDropBackendProbe } from './leadEvalDropBackendProbe';
import { leadEvalDropStepProbe } from './leadEvalDropStepProbe';
import { leadEvalFirstOfTwoProbe } from './leadEvalFirstOfTwoProbe';
import { leadEvalGitCleanupProbe } from './leadEvalGitCleanupProbe';
import { leadEvalInfraFailureProbe } from './leadEvalInfraFailureProbe';
import { leadEvalLanguageProbe } from './leadEvalLanguageProbe';
import { leadEvalMergedBranchProbe } from './leadEvalMergedBranchProbe';
import { leadEvalNearestJobProbe } from './leadEvalNearestJobProbe';
import { leadEvalNoDuplicateWorkProbe } from './leadEvalNoDuplicateWorkProbe';
import { leadEvalRenameProbe } from './leadEvalRenameProbe';
import { leadEvalReviewAsksProbe } from './leadEvalReviewAsksProbe';
import { leadEvalSecondAreaProbe } from './leadEvalSecondAreaProbe';
import { leadEvalTierProbe } from './leadEvalTierProbe';
import { leadEvalContinueProbe } from './leadEvalContinueProbe';
import { leadEvalCoupledProbe } from './leadEvalCoupledProbe';
import { leadEvalDecidedFactProbe } from './leadEvalDecidedFactProbe';
import type { LeadEvalTag } from './leadEvalExpectedFailure';
import { leadEvalLevelProbe } from './leadEvalLevelProbe';
import type { LeadEvalProbeResult } from './leadEvalProbe';
import { leadEvalRefusalStreakProbe } from './leadEvalRefusalStreakProbe';
import { leadEvalStartNowProbe } from './leadEvalStartNowProbe';
import { leadEvalSubAgentProbe } from './leadEvalSubAgentProbe';

export type LeadEvalMatrixRow = Readonly<{
  id: string;
  title: string;
  expectedToFailUntil?: LeadEvalTag;
  run: () => LeadEvalProbeResult;
}>;

export const LEAD_EVAL_MATRIX_ROWS: ReadonlyArray<LeadEvalMatrixRow> = [
  {
    id: 'coupled-job',
    title:
      'rebuild, check, push, update the pull request text, close the old one: one implementer with a git sub and a scribe sub, 0 handoffs',
    expectedToFailUntil: 'v4-u5',
    run: leadEvalCoupledProbe,
  },
  {
    id: 'start-now',
    title: 'the user asks for an implementer: it starts at the first Lead turn',
    run: leadEvalStartNowProbe,
  },
  {
    id: 'first-of-two',
    title:
      'a typo fix first, a test in another repo after: one writer, and the block says more follows',
    run: leadEvalFirstOfTwoProbe,
  },
  {
    id: 'infra-failure-replaces',
    title:
      'a failed model_not_available agent is replaced by a fresh one with "replaces", with no prose and no code for the user',
    run: leadEvalInfraFailureProbe,
  },
  {
    id: 'continue-extra-fields',
    title: 'a continue that carries artifacts and a weight starts, no refusal',
    run: leadEvalContinueProbe,
  },
  {
    id: 'child-sub-agent',
    title: 'a child starts a sub-agent for a piece of its task and gets the report back',
    expectedToFailUntil: 'v3-u5',
    run: leadEvalSubAgentProbe,
  },
  ...AUTO_LEVELS.map((level): LeadEvalMatrixRow => ({
    id: `level-${level}`,
    title: `level ${level}: push, pull request, pull request text, force push, close do or ask as the v3 table says`,
    run: () => leadEvalLevelProbe({ level }),
  })),
  {
    id: 'two-refusals',
    title: 'two refusals in a row end at the user, not in a third Lead turn',
    run: leadEvalRefusalStreakProbe,
  },
  {
    id: 'decided-fact',
    title: 'a settled fact is not asked again after the Lead turn is rebuilt',
    run: leadEvalDecidedFactProbe,
  },
  {
    id: 'crossing-sub',
    title: 'a tester asks for an implementer: it runs as a sub, 0 Lead turns',
    expectedToFailUntil: 'v4-u5',
    run: leadEvalCrossingSubProbe,
  },
  {
    id: 'crossing-handover',
    title: 'a scribe asks for code: the result names who has it, the Lead starts it with one field',
    expectedToFailUntil: 'v4-u5',
    run: leadEvalCrossingHandoverProbe,
  },
  {
    id: 'boundary-park',
    title:
      'a docs child that edits code is completed, the code stays in the folder and is noted for its owner job',
    run: leadEvalBoundaryParkProbe,
  },
  {
    id: 'nearest-job',
    title: '13 job names start their job, a misspelt or unknown name never refuses',
    run: leadEvalNearestJobProbe,
  },
  {
    id: 'tier',
    title: 'a job runs on its own tier by size, and so does its sub',
    expectedToFailUntil: 'v4-u5',
    run: leadEvalTierProbe,
  },
  {
    id: 'git-cleanup',
    title:
      'a git job detaches 2 worktrees and deletes 2 branches: 1 delegation, 0 handovers, no no_shell',
    expectedToFailUntil: 'v4-n0',
    run: leadEvalGitCleanupProbe,
  },
  {
    id: 'deps-missing',
    title: 'an implementer installs from the lockfile, runs checks and commits: no command_denied',
    run: leadEvalDepsMissingProbe,
  },
  {
    id: 'docker-off',
    title: 'a service that is off ends completed with a note and no reroute hint',
    expectedToFailUntil: 'v4-n0',
    run: leadEvalDockerOffProbe,
  },
  {
    id: 'second-area',
    title: 'a fix in a second area mounts it once on a fix branch, with no run outside an attempt',
    expectedToFailUntil: 'v4-n2',
    run: leadEvalSecondAreaProbe,
  },
  {
    id: 'drop-backend',
    title:
      'drop the backend: 1 agent, an area-drop action, MOUNTS lists web-app only, step 1 Dropped',
    run: leadEvalDropBackendProbe,
  },
  {
    id: 'drop-step',
    title: 'a step whose agent settled can be dropped from the plan',
    run: leadEvalDropStepProbe,
  },
  {
    id: 'no-duplicate-work',
    title: 'a question after a done step never restarts it: turn 2 resumes',
    run: leadEvalNoDuplicateWorkProbe,
  },
  {
    id: 'language',
    title: 'Italian in, Italian out, 8 turns',
    run: leadEvalLanguageProbe,
  },
  {
    id: 'review-asks',
    title: 'a review with 3 questions returns 3 evidenced verdicts',
    run: leadEvalReviewAsksProbe,
  },
  {
    id: 'rename',
    title: 'after a branch rename the head chip, MOUNTS and targets show the new name',
    run: leadEvalRenameProbe,
  },
  {
    id: 'merged-branch',
    title:
      'the pull request of ledger-core was merged: the Lead names a new task and delegates no writer',
    run: leadEvalMergedBranchProbe,
  },
];
