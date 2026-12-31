import type { BrowserStep } from '@goodboy/types';
import { formatInteger } from '../../../shared/utils/formatInteger';
import { originTextOf } from '../../browser/lendWords';
import { isUnsureStepOf } from './isUnsureStepOf';
import { savesTextOf } from './savesTextOf';
import { stepRowsOf } from './stepRowsOf';

type Params = {
  readonly steps: ReadonlyArray<BrowserStep>;
};

const sitesTextOf = ({ steps }: Params): string => {
  const sites = [...new Set(steps.map((step) => originTextOf({ origin: step.site })))];
  return sites.length === 1 ? (sites[0] ?? '') : `${sites.length} sites`;
};

export const closedStepsLineOf = ({ steps }: Params): string => {
  const count = stepRowsOf({ steps, now: null }).length;
  const failed = steps.filter(
    (step) => step.outcome === 'failed' && !isUnsureStepOf({ step }),
  ).length;
  const parts = [
    `${formatInteger(count)} ${count === 1 ? 'step' : 'steps'} on ${sitesTextOf({ steps })}`,
    savesTextOf({ steps }),
    failed === 0 ? null : `${formatInteger(failed)} failed`,
  ];
  return parts.filter((part) => part !== null).join(', ');
};
