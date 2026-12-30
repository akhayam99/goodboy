import type { Tone } from '@goodboy/ui';
import { countNoun } from '../../shared/utils/countNoun';
import { formatAge } from '../../shared/utils/time/formatAge';
import type { LocalCheckResult } from '../../store/slices/local-checks/state';
import type { BranchNextStep } from './branchNextStepOf';
import { computerWord } from '../../shared/platform/computerWord';

export type BranchStartLine = {
  readonly word: string;
  readonly tone: Tone;
  readonly check: BranchStartCheck | null;
};

type BranchStartCheck = {
  readonly word: string;
  readonly tone: Tone;
};

type Params = {
  readonly step: BranchNextStep;
  readonly localCheck: LocalCheckResult | null;
  readonly now: number;
};

type CheckParams = Pick<Params, 'localCheck' | 'now'> & {
  readonly unpushed: number;
};

const checkOf = ({ localCheck, now, unpushed }: CheckParams): BranchStartCheck | null => {
  if (localCheck === null || (localCheck.outcome === 'passed' && unpushed > 0)) {
    return null;
  }
  const age = formatAge({ from: localCheck.at, now });
  const when = age === '' ? '' : `, ${age}`;
  return localCheck.outcome === 'passed'
    ? { word: `Pre-push hook passed${when}`, tone: 'success' }
    : { word: `Pre-push hook declined${when}`, tone: 'danger' };
};

type StoppedParams = Pick<Params, 'step'>;

const stoppedWordOf = ({ step }: StoppedParams): Pick<BranchStartLine, 'word' | 'tone'> | null => {
  if (step.state === 'conflict') {
    return { word: 'Rebasing', tone: 'warning' };
  }
  const originOnly = step.originOnly ?? 0;
  if (originOnly > 0 && step.unpushed === 0) {
    return {
      word: `${countNoun({ count: originOnly, one: 'commit' })} only on origin`,
      tone: 'warning',
    };
  }
  return null;
};

export const branchStartLineOf = ({ step, localCheck, now }: Params): BranchStartLine => {
  const check = checkOf({ localCheck, now, unpushed: step.unpushed });
  const stopped = stoppedWordOf({ step });
  if (stopped !== null) {
    return { ...stopped, check };
  }
  if (step.unpushed > 0) {
    return {
      word: `${countNoun({ count: step.unpushed, one: 'commit' })}, only on this ${computerWord()}`,
      tone: 'neutral',
      check,
    };
  }
  return {
    word: step.isPushed ? 'Up to date with origin' : 'Not pushed',
    tone: 'neutral',
    check,
  };
};
