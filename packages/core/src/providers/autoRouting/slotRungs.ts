import type { StepSize } from '@goodboy/types';
import { JOBS, type AutoJobTier } from '../../auto/jobs';
import type { AutoSlotId } from './autoJob';
import type { AutoSlot } from './autoTypes';
import type { Rung } from './effortLadder';

type SlotRung = {
  readonly small: Rung;
  readonly normal: Rung;
  readonly large: Rung;
};

type FixedParams = {
  readonly rung: Rung;
};

const fixed = ({ rung }: FixedParams): SlotRung => ({ small: rung, normal: rung, large: rung });

const TIER_RUNGS = {
  light: { small: 'light', normal: 'light', large: 'standard' },
  builder: { small: 'light', normal: 'standard', large: 'hard' },
  reviewer: { small: 'standard', normal: 'hard', large: 'hard' },
  checker: { small: 'standard', normal: 'hard', large: 'top' },
  planner: { small: 'hard', normal: 'hard', large: 'top' },
} as const satisfies Readonly<Record<AutoJobTier, SlotRung>>;

const WRITER: SlotRung = { small: 'standard', normal: 'standard', large: 'hard' };

type TierParams = {
  readonly tier: AutoJobTier;
};

const tierRungOf = ({ tier }: TierParams): SlotRung => TIER_RUNGS[tier];

export const SLOT_RUNGS: Readonly<Record<AutoSlotId, SlotRung>> = {
  scout: tierRungOf({ tier: JOBS.scout.tier }),
  investigator: tierRungOf({ tier: JOBS.investigator.tier }),
  planner: tierRungOf({ tier: JOBS.planner.tier }),
  implementer: tierRungOf({ tier: JOBS.implementer.tier }),
  tester: tierRungOf({ tier: JOBS.tester.tier }),
  resolver: TIER_RUNGS.builder,
  'ci-fixer': tierRungOf({ tier: JOBS['ci-fixer'].tier }),
  reviewer: tierRungOf({ tier: JOBS.reviewer.tier }),
  'ci-debugger': TIER_RUNGS.checker,
  docs: tierRungOf({ tier: JOBS.docs.tier }),
  scribe: tierRungOf({ tier: JOBS.scribe.tier }),
  rewriter: WRITER,
  git: tierRungOf({ tier: JOBS.git.tier }),
  report: WRITER,
  wireframe: WRITER,
  auto: fixed({ rung: 'standard' }),
  custom: fixed({ rung: 'standard' }),
  summarizer: fixed({ rung: 'quick' }),
  learnings: fixed({ rung: 'quick' }),
  plan_generation: fixed({ rung: 'standard' }),
  prose_polish: fixed({ rung: 'quick' }),
  agent_naming: fixed({ rung: 'quick' }),
  issue_brief: fixed({ rung: 'quick' }),
  workflow_orchestrator: fixed({ rung: 'standard' }),
  question_delegate: fixed({ rung: 'standard' }),
  pr_draft: fixed({ rung: 'light' }),
  rebase: fixed({ rung: 'standard' }),
  recheck: fixed({ rung: 'light' }),
  voice_coordinator: fixed({ rung: 'standard' }),
};

type LowestParams = {
  readonly slot: AutoSlot;
};

export const lowestRungOf = ({ slot }: LowestParams): Rung => {
  if (slot.kind === 'task') {
    return 'quick';
  }
  return slot.id === 'planner' ? 'hard' : 'light';
};

type RungParams = {
  readonly slot: AutoSlotId;
  readonly size?: StepSize | null;
};

export const rungForStep = ({ slot, size }: RungParams): Rung => {
  const rungs = SLOT_RUNGS[slot];
  if (size === 'small') {
    return rungs.small;
  }
  if (size === 'large') {
    return rungs.large;
  }
  return rungs.normal;
};

export const isSizeMovingRung = ({ slot, size }: RungParams): boolean =>
  rungForStep({ slot, size }) !== rungForStep({ slot, size: null });
