import { AUTO_LEVELS } from '../level';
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
      'rebuild, check, push, update the pull request text, close the old one: one builder, 0 handoffs',
    expectedToFailUntil: 'v3-u3',
    run: leadEvalCoupledProbe,
  },
  {
    id: 'start-now',
    title: 'the user asks for an implementer: it starts at the first Lead turn',
    run: leadEvalStartNowProbe,
  },
  {
    id: 'continue-extra-fields',
    title: 'a continue that carries artifacts and a weight starts, no refusal',
    expectedToFailUntil: 'v3-u6',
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
    expectedToFailUntil: 'v3-u4',
    run: () => leadEvalLevelProbe({ level }),
  })),
  {
    id: 'two-refusals',
    title: 'two refusals in a row end at the user, not in a third Lead turn',
    expectedToFailUntil: 'v3-u7',
    run: leadEvalRefusalStreakProbe,
  },
  {
    id: 'decided-fact',
    title: 'a settled fact is not asked again after the Lead turn is rebuilt',
    expectedToFailUntil: 'v3-u7',
    run: leadEvalDecidedFactProbe,
  },
];
